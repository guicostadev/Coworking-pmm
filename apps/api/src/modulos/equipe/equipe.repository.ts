import { Injectable } from '@nestjs/common';
import type { Tx } from '../../comum/auditoria/auditoria.service.js';
import { novoId } from '../../comum/ids.js';
import { PrismaService } from '../../comum/prisma/prisma.service.js';

const COM_PERFIS = {
  perfis: { include: { perfil: true }, orderBy: { perfil: { nome: 'asc' } } },
} as const;
const COM_PERMISSOES = { permissoes: true } as const;

/** Único ponto de acesso ao banco para servidores, perfis e permissões da equipe (US6). */
@Injectable()
export class EquipeRepository {
  constructor(private readonly prisma: PrismaService) {}

  // ── Servidores ──
  listarServidores() {
    return this.prisma.servidor.findMany({ orderBy: { name: 'asc' }, include: COM_PERFIS });
  }

  servidor(id: string, tx: Tx | PrismaService = this.prisma) {
    return tx.servidor.findUnique({ where: { id }, include: COM_PERFIS });
  }

  porUsuario(usuario: string) {
    return this.prisma.servidor.findUnique({ where: { username: usuario.toLowerCase() } });
  }

  porEmail(email: string) {
    return this.prisma.servidor.findUnique({ where: { email: email.toLowerCase() } });
  }

  async definirPerfis(tx: Tx, servidorId: string, perfilIds: string[]): Promise<void> {
    await tx.servidorPerfil.deleteMany({ where: { servidorId } });
    await tx.servidorPerfil.createMany({
      data: perfilIds.map((perfilId) => ({ servidorId, perfilId })),
    });
  }

  /** Desativa e encerra as sessões na mesma transação (FR-035). */
  async desativar(tx: Tx, id: string): Promise<void> {
    await tx.servidor.update({ where: { id }, data: { ativo: false, desativadoEm: new Date() } });
    await tx.sessao.deleteMany({ where: { userId: id } });
  }

  async reativar(tx: Tx, id: string): Promise<void> {
    await tx.servidor.update({
      where: { id },
      data: { ativo: true, desativadoEm: null, tentativasFalhas: 0, bloqueadoAte: null },
    });
  }

  /** Marca a senha como provisória: a próxima entrada obriga a troca; sessões abertas caem. */
  async exigirTrocaDeSenha(tx: Tx, id: string): Promise<void> {
    await tx.servidor.update({
      where: { id },
      data: { deveTrocarSenha: true, tentativasFalhas: 0, bloqueadoAte: null },
    });
    await tx.sessao.deleteMany({ where: { userId: id } });
  }

  // ── Perfis ──
  listarPerfis() {
    return this.prisma.perfil.findMany({ orderBy: { nome: 'asc' }, include: COM_PERMISSOES });
  }

  perfisPorIds(ids: string[]) {
    return this.prisma.perfil.findMany({ where: { id: { in: ids } } });
  }

  perfil(id: string, tx: Tx | PrismaService = this.prisma) {
    return tx.perfil.findUnique({ where: { id }, include: COM_PERMISSOES });
  }

  perfilPorNome(nome: string) {
    return this.prisma.perfil.findUnique({ where: { nome } });
  }

  async criarPerfil(tx: Tx, nome: string, permissoes: string[], atorId: string) {
    return tx.perfil.create({
      data: {
        id: novoId(),
        nome,
        criadoPor: atorId,
        atualizadoPor: atorId,
        permissoes: { create: permissoes.map((permissao) => ({ permissao })) },
      },
      include: COM_PERMISSOES,
    });
  }

  async atualizarPerfil(tx: Tx, id: string, nome: string, permissoes: string[], atorId: string) {
    await tx.perfilPermissao.deleteMany({ where: { perfilId: id } });
    await tx.perfilPermissao.createMany({
      data: permissoes.map((permissao) => ({ perfilId: id, permissao })),
    });
    return tx.perfil.update({
      where: { id },
      data: { nome, atualizadoPor: atorId },
      include: COM_PERMISSOES,
    });
  }

  // ── Garantias de continuidade ──
  /**
   * Serializa as alterações de equipe: quem mexe em perfis ou contas segura todas as linhas de
   * `perfil` até o fim da transação. Assim duas alterações simultâneas não passam juntas pela
   * checagem do "último administrador/autorizador" (funciona em MySQL e PostgreSQL).
   */
  async trancarPerfis(tx: Tx): Promise<void> {
    await tx.$queryRaw`SELECT id FROM perfil FOR UPDATE`;
  }

  /** Quantos servidores ATIVOS têm a permissão (por qualquer um dos seus perfis). */
  contarAtivosComPermissao(tx: Tx, permissao: string): Promise<number> {
    return tx.servidor.count({
      where: {
        ativo: true,
        perfis: { some: { perfil: { permissoes: { some: { permissao } } } } },
      },
    });
  }
}
