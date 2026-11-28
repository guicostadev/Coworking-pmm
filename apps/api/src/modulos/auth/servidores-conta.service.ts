import { usuarioSchema } from '@coworking/contratos';
import { Injectable } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { ServidoresRepository } from './servidores.repository.js';

export interface NovaConta {
  usuario: string;
  nome: string;
  email: string;
  senha: string;
  /** Senha provisória entregue pelo administrador: obriga a troca no primeiro acesso (FR-033). */
  deveTrocarSenha?: boolean;
}

/**
 * Criação, desativação e redefinição de contas de servidores (FR-035). Usa o contexto interno do
 * Better Auth para gravar o hash da senha do mesmo jeito que a biblioteca grava.
 */
@Injectable()
export class ServidoresContaService {
  constructor(
    private readonly repositorio: ServidoresRepository,
    private readonly authService: AuthService,
  ) {}

  async criarConta(dados: NovaConta): Promise<{ id: string }> {
    const ctx = await this.authService.auth.$context;
    const usuario = usuarioSchema.parse(dados.usuario).toLowerCase();
    const hash = await ctx.password.hash(dados.senha);
    const user = await ctx.internalAdapter.createUser(
      {
        name: dados.nome,
        email: dados.email.trim().toLowerCase(),
        emailVerified: true,
        username: usuario,
        displayUsername: dados.usuario.trim(),
      },
      { method: 'admin' }, // contas só pelo administrador (FR-035)
    );
    await ctx.internalAdapter.createAccount({
      userId: user.id,
      providerId: 'credential',
      accountId: user.id,
      password: hash,
    });
    if (dados.deveTrocarSenha) {
      await this.repositorio.definirTrocaDeSenha(user.id, true);
    }
    return { id: user.id };
  }

  /** Desativa a conta e encerra todas as sessões abertas na hora (FR-035; US6 cenário 4). */
  async desativar(servidorId: string): Promise<void> {
    await this.repositorio.desativar(servidorId);
  }

  async reativar(servidorId: string): Promise<void> {
    await this.repositorio.reativar(servidorId);
  }
}
