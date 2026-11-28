import { usuarioSchema } from '@coworking/contratos';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../comum/prisma/prisma.service.js';
import { AuthService } from './auth.service.js';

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
    private readonly prisma: PrismaService,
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
      await this.prisma.servidor.update({
        where: { id: user.id },
        data: { deveTrocarSenha: true },
      });
    }
    return { id: user.id };
  }

  /** Desativa a conta e encerra todas as sessões abertas na hora (FR-035; US6 cenário 4). */
  async desativar(servidorId: string): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.servidor.update({
        where: { id: servidorId },
        data: { ativo: false, desativadoEm: new Date() },
      }),
      this.prisma.sessao.deleteMany({ where: { userId: servidorId } }),
    ]);
  }

  async reativar(servidorId: string): Promise<void> {
    await this.prisma.servidor.update({
      where: { id: servidorId },
      data: { ativo: true, desativadoEm: null, tentativasFalhas: 0, bloqueadoAte: null },
    });
  }
}
