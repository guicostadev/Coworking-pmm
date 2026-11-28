import { type CanActivate, type ExecutionContext, Injectable, Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Permissao } from '@coworking/contratos';
import type { Request } from 'express';
import { fromNodeHeaders } from 'better-auth/node';
import { AuthService } from '../../modulos/auth/auth.service.js';
import { ErroNegocio } from '../erros/erro-negocio.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  POLITICA_AUTENTICADO,
  POLITICA_PERMISSOES,
  POLITICA_PUBLICA,
  type ServidorAtual,
} from './politica.js';

/** Rotas que um servidor com senha provisória ainda pode usar (FR-033). */
const LIBERADAS_COM_SENHA_PROVISORIA = new Set([
  '/api/v1/eu',
  '/api/v1/auth/change-password',
  '/api/v1/auth/sign-out',
]);

/**
 * Guard global. Falha fechado: rota sem política declarada (`@Publico`, `@Autenticado` ou
 * `@Permissoes`) é negada. Também confere conta ativa e carrega as permissões efetivas.
 */
@Injectable()
export class SessaoGuard implements CanActivate {
  private readonly log = new Logger(SessaoGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly authService: AuthService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    const alvos = [contexto.getHandler(), contexto.getClass()];
    const publica = this.reflector.getAllAndOverride<boolean>(POLITICA_PUBLICA, alvos);
    if (publica) return true;

    const exigidas = this.reflector.getAllAndOverride<Permissao[] | undefined>(
      POLITICA_PERMISSOES,
      alvos,
    );
    const autenticado = this.reflector.getAllAndOverride<boolean>(POLITICA_AUTENTICADO, alvos);
    if (!exigidas && !autenticado) {
      this.log.error(
        `Rota sem política de acesso: ${contexto.getClass().name}.${contexto.getHandler().name}`,
      );
      throw new ErroNegocio(403, 'SEM_PERMISSAO', 'Você não tem permissão para esta ação.');
    }

    const req = contexto.switchToHttp().getRequest<Request>();
    const sessao = await this.authService.auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });
    if (!sessao) throw new ErroNegocio(401, 'NAO_AUTENTICADO', 'É preciso entrar para continuar.');

    const servidor = await this.carregar(sessao.user.id);
    if (!servidor)
      throw new ErroNegocio(401, 'NAO_AUTENTICADO', 'É preciso entrar para continuar.');
    req.servidor = servidor;

    const caminho = (req.originalUrl ?? req.url).split('?')[0] ?? '';
    if (servidor.deveTrocarSenha && !LIBERADAS_COM_SENHA_PROVISORIA.has(caminho)) {
      throw new ErroNegocio(
        403,
        'TROCA_DE_SENHA_OBRIGATORIA',
        'Troque a senha provisória para continuar.',
      );
    }
    if (exigidas && !exigidas.every((p) => servidor.permissoes.has(p))) {
      throw new ErroNegocio(403, 'SEM_PERMISSAO', 'Você não tem permissão para esta ação.');
    }
    return true;
  }

  private async carregar(id: string): Promise<ServidorAtual | null> {
    const s = await this.prisma.servidor.findUnique({
      where: { id },
      include: { perfis: { include: { perfil: { include: { permissoes: true } } } } },
    });
    if (!s || !s.ativo) return null; // conta desativada perde o acesso na hora (FR-035)
    return {
      id: s.id,
      nome: s.name,
      usuario: s.username,
      email: s.email,
      deveTrocarSenha: s.deveTrocarSenha,
      perfis: s.perfis.map((p) => p.perfil.nome),
      permissoes: new Set(
        s.perfis.flatMap((p) => p.perfil.permissoes.map((x) => x.permissao as Permissao)),
      ),
    };
  }
}
