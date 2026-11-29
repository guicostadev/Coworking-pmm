import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../comum/prisma/prisma.service.js';

/** Único ponto de acesso ao banco para contas de servidores e suas sessões. */
@Injectable()
export class ServidoresRepository {
  constructor(private readonly prisma: PrismaService) {}

  porId(id: string) {
    return this.prisma.servidor.findUnique({ where: { id } });
  }

  porUsuario(username: string) {
    return this.prisma.servidor.findUnique({ where: { username } });
  }

  /** Servidor com perfis e permissões, para montar o contexto da requisição. */
  comPerfisEPermissoes(id: string) {
    return this.prisma.servidor.findUnique({
      where: { id },
      include: { perfis: { include: { perfil: { include: { permissoes: true } } } } },
    });
  }

  async excluirSessoes(servidorId: string): Promise<void> {
    await this.prisma.sessao.deleteMany({ where: { userId: servidorId } });
  }

  async zerarTentativas(id: string): Promise<void> {
    await this.prisma.servidor.update({
      where: { id },
      data: { tentativasFalhas: 0, bloqueadoAte: null },
    });
  }

  /** Incremento atômico: tentativas simultâneas não "perdem" contagem. Devolve o total atual. */
  async incrementarTentativas(id: string): Promise<number> {
    const s = await this.prisma.servidor.update({
      where: { id },
      data: { tentativasFalhas: { increment: 1 } },
    });
    return s.tentativasFalhas;
  }

  async bloquearAte(id: string, ate: Date): Promise<void> {
    await this.prisma.servidor.update({
      where: { id },
      data: { tentativasFalhas: 0, bloqueadoAte: ate },
    });
  }

  async definirTrocaDeSenha(id: string, deveTrocar: boolean): Promise<void> {
    await this.prisma.servidor.update({ where: { id }, data: { deveTrocarSenha: deveTrocar } });
  }

  /** Desativa e encerra todas as sessões na mesma transação (FR-035). */
  async desativar(id: string): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.servidor.update({
        where: { id },
        data: { ativo: false, desativadoEm: new Date() },
      }),
      this.prisma.sessao.deleteMany({ where: { userId: id } }),
    ]);
  }

  async reativar(id: string): Promise<void> {
    await this.prisma.servidor.update({
      where: { id },
      data: { ativo: true, desativadoEm: null, tentativasFalhas: 0, bloqueadoAte: null },
    });
  }
}
