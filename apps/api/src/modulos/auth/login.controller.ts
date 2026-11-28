import { Body, Controller, HttpCode, Post, Req, Res } from '@nestjs/common';
import { fromNodeHeaders } from 'better-auth/node';
import type { Request, Response } from 'express';
import { entradaLoginSchema, trocaSenhaSchema } from '@coworking/contratos';
import { ErroNegocio } from '../../comum/erros/erro-negocio.js';
import { Autenticado, Publico } from '../../comum/permissoes/politica.js';
import { PrismaService } from '../../comum/prisma/prisma.service.js';
import { AuthService } from './auth.service.js';

const MAX_TENTATIVAS = 5;
const BLOQUEIO_MS = 15 * 60 * 1000;

/** Copia os cookies de sessão que o Better Auth montou para a resposta do Express. */
function repassarCookies(origem: globalThis.Response, res: Response): void {
  const cookies = origem.headers.getSetCookie();
  if (cookies.length) res.setHeader('set-cookie', cookies);
}

@Controller('auth')
export class LoginController {
  constructor(
    private readonly authService: AuthService,
    private readonly prisma: PrismaService,
  ) {}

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
    const usuario = parsed.data.usuario.trim().toLowerCase();

    const servidor = await this.prisma.servidor.findUnique({ where: { username: usuario } });
    const agora = new Date();
    if (servidor?.bloqueadoAte && servidor.bloqueadoAte > agora) {
      throw new ErroNegocio(
        429,
        'CONTA_BLOQUEADA',
        'Conta bloqueada temporariamente por tentativas erradas.',
        {
          ate: servidor.bloqueadoAte.toISOString(),
        },
      );
    }

    // Usuário fora do padrão faz o Better Auth lançar erro em vez de devolver 401: tratamos igual.
    const resposta = await this.authService.auth.api
      .signInUsername({
        body: { username: usuario, password: parsed.data.senha },
        headers: fromNodeHeaders(req.headers),
        asResponse: true,
      })
      .catch(() => null);

    if (!resposta?.ok) {
      if (servidor) await this.registrarFalha(servidor.id);
      throw new ErroNegocio(401, 'CREDENCIAIS_INVALIDAS', 'Usuário ou senha incorretos.');
    }
    if (servidor && !servidor.ativo) {
      // Senha certa, conta desativada: derruba a sessão que acabou de nascer.
      await this.prisma.sessao.deleteMany({ where: { userId: servidor.id } });
      throw new ErroNegocio(403, 'CONTA_DESATIVADA', 'Esta conta está desativada.');
    }
    if (servidor) {
      await this.prisma.servidor.update({
        where: { id: servidor.id },
        data: { tentativasFalhas: 0, bloqueadoAte: null },
      });
    }
    repassarCookies(resposta, res);
    return { deveTrocarSenha: servidor?.deveTrocarSenha ?? false };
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
    const resposta = await this.authService.auth.api.changePassword({
      body: {
        currentPassword: parsed.data.senhaAtual,
        newPassword: parsed.data.novaSenha,
        revokeOtherSessions: true,
      },
      headers: fromNodeHeaders(req.headers),
      asResponse: true,
    });
    if (!resposta.ok) {
      throw new ErroNegocio(400, 'SENHA_ATUAL_INCORRETA', 'A senha atual está incorreta.');
    }
    await this.prisma.servidor.update({
      where: { id: req.servidor!.id },
      data: { deveTrocarSenha: false },
    });
    repassarCookies(resposta, res);
    return { ok: true };
  }

  private async registrarFalha(servidorId: string): Promise<void> {
    // Incremento atômico: tentativas simultâneas não "perdem" contagem.
    const atualizado = await this.prisma.servidor.update({
      where: { id: servidorId },
      data: { tentativasFalhas: { increment: 1 } },
    });
    if (atualizado.tentativasFalhas >= MAX_TENTATIVAS) {
      await this.prisma.servidor.update({
        where: { id: servidorId },
        data: { tentativasFalhas: 0, bloqueadoAte: new Date(Date.now() + BLOQUEIO_MS) },
      });
    }
  }
}
