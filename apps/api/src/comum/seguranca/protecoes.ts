import type { NextFunction, Request, Response } from 'express';
import { LimitadorDeJanela } from './limitador.js';

const METODOS_SEGUROS = new Set(['GET', 'HEAD', 'OPTIONS']);
export const CABECALHO_CSRF = 'x-coworking-csrf';

function erro(res: Response, status: number, codigo: string, mensagem: string): void {
  res.status(status).json({ erro: { codigo, mensagem } });
}

/** Origens aceitas: a do sistema (`APP_URL`); sem a variável, apenas as portas locais de desenvolvimento. */
export function origensPermitidas(): Set<string> {
  const url = process.env.APP_URL;
  if (url) return new Set([new URL(url).origin]);
  return new Set(['http://localhost:8080', 'http://localhost:3000']);
}

/**
 * CSRF para quem altera dados (POST/PUT/PATCH/DELETE):
 * - com `Origin` (todo navegador envia em requisição entre origens), ele precisa ser o do sistema;
 * - sem `Origin` mas com cookie, exige o cabeçalho `X-Coworking-CSRF`, que um site de fora não
 *   consegue enviar sem pré-verificação CORS (a API não a libera);
 * - sem `Origin` e sem cookie não há sessão para abusar.
 * O cookie de sessão já é `SameSite=Lax`; esta é a segunda camada.
 */
export function protecaoCsrf() {
  const permitidas = origensPermitidas();
  return (req: Request, res: Response, next: NextFunction): void => {
    if (METODOS_SEGUROS.has(req.method)) return next();
    const origem = req.headers.origin;
    if (origem) {
      if (permitidas.has(origem)) return next();
      return erro(res, 403, 'ORIGEM_NAO_PERMITIDA', 'Origem da requisição não permitida.');
    }
    if (req.headers.cookie && req.headers[CABECALHO_CSRF] !== '1') {
      return erro(res, 403, 'CSRF_AUSENTE', 'Requisição sem a proteção contra falsificação.');
    }
    next();
  };
}

/** Limite de tentativas de entrada por endereço de rede, contando também usuários inexistentes. */
export function limiteDeLogin() {
  const max = Number(process.env.LIMITE_LOGIN_POR_MINUTO ?? 30);
  const limitador = new LimitadorDeJanela({ max, janelaMs: 60_000 });
  return (req: Request, res: Response, next: NextFunction): void => {
    if (req.method !== 'POST') return next();
    const r = limitador.tentar(req.ip ?? 'desconhecido');
    if (r.permitido) return next();
    res.setHeader('Retry-After', String(r.segundos));
    erro(res, 429, 'LIMITE_DE_TENTATIVAS', 'Muitas tentativas. Tente novamente em instantes.');
  };
}
