import { Injectable } from '@nestjs/common';
import { ErroNegocio } from '../../comum/erros/erro-negocio.js';
import { AuthService } from './auth.service.js';
import { ServidoresRepository } from './servidores.repository.js';

const MAX_TENTATIVAS = 5;
const BLOQUEIO_MS = 15 * 60 * 1000;

type Cabecalhos = Headers;

/** Regras de entrada e troca de senha da equipe (FR-033), sobre o Better Auth. */
@Injectable()
export class LoginService {
  constructor(
    private readonly authService: AuthService,
    private readonly servidores: ServidoresRepository,
  ) {}

  /**
   * A conferência da senha e a sessão são do Better Auth; aqui ficam o bloqueio de 15 min após
   * 5 erros e a recusa de conta desativada. Devolve a resposta do Better Auth (com os cookies).
   */
  async entrar(usuarioBruto: string, senha: string, cabecalhos: Cabecalhos) {
    const usuario = usuarioBruto.trim().toLowerCase();
    const servidor = await this.servidores.porUsuario(usuario);
    const agora = new Date();
    if (servidor?.bloqueadoAte && servidor.bloqueadoAte > agora) {
      throw new ErroNegocio(
        429,
        'CONTA_BLOQUEADA',
        'Conta bloqueada temporariamente por tentativas erradas.',
        { ate: servidor.bloqueadoAte.toISOString() },
      );
    }

    // Usuário fora do padrão faz o Better Auth lançar erro em vez de devolver 401: tratamos igual.
    const resposta = await this.authService.auth.api
      .signInUsername({
        body: { username: usuario, password: senha },
        headers: cabecalhos,
        asResponse: true,
      })
      .catch(() => null);

    if (!resposta?.ok) {
      if (servidor) await this.registrarFalha(servidor.id);
      throw new ErroNegocio(401, 'CREDENCIAIS_INVALIDAS', 'Usuário ou senha incorretos.');
    }
    if (servidor && !servidor.ativo) {
      // Senha certa, conta desativada: derruba a sessão que acabou de nascer.
      await this.servidores.excluirSessoes(servidor.id);
      throw new ErroNegocio(403, 'CONTA_DESATIVADA', 'Esta conta está desativada.');
    }
    if (servidor) await this.servidores.zerarTentativas(servidor.id);
    return { resposta, deveTrocarSenha: servidor?.deveTrocarSenha ?? false };
  }

  /** Troca de senha (inclusive a obrigatória da provisória); encerra as outras sessões. */
  async trocarSenha(
    servidorId: string,
    senhaAtual: string,
    novaSenha: string,
    cabecalhos: Cabecalhos,
  ) {
    const resposta = await this.authService.auth.api.changePassword({
      body: { currentPassword: senhaAtual, newPassword: novaSenha, revokeOtherSessions: true },
      headers: cabecalhos,
      asResponse: true,
    });
    if (!resposta.ok) {
      throw new ErroNegocio(400, 'SENHA_ATUAL_INCORRETA', 'A senha atual está incorreta.');
    }
    await this.servidores.definirTrocaDeSenha(servidorId, false);
    return resposta;
  }

  private async registrarFalha(servidorId: string): Promise<void> {
    const tentativas = await this.servidores.incrementarTentativas(servidorId);
    if (tentativas >= MAX_TENTATIVAS) {
      await this.servidores.bloquearAte(servidorId, new Date(Date.now() + BLOQUEIO_MS));
    }
  }
}
