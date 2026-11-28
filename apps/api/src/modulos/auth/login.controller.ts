import { Body, Controller, HttpCode, Post, Req, Res } from '@nestjs/common';
import { fromNodeHeaders } from 'better-auth/node';
import type { Request, Response } from 'express';
import { entradaLoginSchema, trocaSenhaSchema } from '@coworking/contratos';
import { ErroNegocio } from '../../comum/erros/erro-negocio.js';
import { Autenticado, Publico } from '../../comum/permissoes/politica.js';
import { LoginService } from './login.service.js';

/** Copia os cookies de sessão que o Better Auth montou para a resposta do Express. */
function repassarCookies(origem: globalThis.Response, res: Response): void {
  const cookies = origem.headers.getSetCookie();
  if (cookies.length) res.setHeader('set-cookie', cookies);
}

@Controller('auth')
export class LoginController {
  constructor(private readonly servico: LoginService) {}

  /**
   * Entrada por usuário e senha (FR-033). A conferência da senha e a sessão são do Better Auth;
   * aqui ficam o bloqueio de 15 min após 5 erros e a recusa de conta desativada.
   */
  @Publico()
  @Post('sign-in/username')
  @HttpCode(200)
  async entrar(
    @Body() corpo: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const parsed = entradaLoginSchema.safeParse(corpo);
    if (!parsed.success) throw new ErroNegocio(400, 'ENTRADA_INVALIDA', 'Informe usuário e senha.');
    const { resposta, deveTrocarSenha } = await this.servico.entrar(
      parsed.data.usuario,
      parsed.data.senha,
      fromNodeHeaders(req.headers),
    );
    repassarCookies(resposta, res);
    return { deveTrocarSenha };
  }

  /** Troca de senha (inclusive a obrigatória da provisória); encerra as outras sessões. */
  @Autenticado()
  @Post('change-password')
  @HttpCode(200)
  async trocarSenha(
    @Body() corpo: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const parsed = trocaSenhaSchema.safeParse(corpo);
    if (!parsed.success) {
      throw new ErroNegocio(
        400,
        'SENHA_FRACA',
        parsed.error.issues[0]?.message ?? 'Senha inválida.',
      );
    }
    const resposta = await this.servico.trocarSenha(
      req.servidor!.id,
      parsed.data.senhaAtual,
      parsed.data.novaSenha,
      fromNodeHeaders(req.headers),
    );
    repassarCookies(resposta, res);
    return { ok: true };
  }
}
