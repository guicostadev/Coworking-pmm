import { Injectable } from '@nestjs/common';
import type { Tx } from '../../comum/auditoria/auditoria.service.js';
import { PrismaService } from '../../comum/prisma/prisma.service.js';
import type { TipoRequisicaoDados } from '../../gerado/prisma/client.js';

/** Único ponto de acesso ao banco para imagem, requisições e exportação de dados pessoais (US8). */
@Injectable()
export class LgpdRepository {
  constructor(private readonly prisma: PrismaService) {}

  pessoa(id: string) {
    return this.prisma.pessoa.findUnique({
      where: { id },
      select: { id: true, situacaoCadastro: true },
    });
  }

  // ── Autorização de imagem ──
  imagens(pessoaId: string) {
    return this.prisma.autorizacaoImagem.findMany({
      where: { pessoaId },
      orderBy: [{ autorizadaEm: 'asc' }, { criadoEm: 'asc' }],
    });
  }

  imagemVigente(tx: Tx, pessoaId: string) {
    return tx.autorizacaoImagem.findFirst({ where: { pessoaId, vigente: true } });
  }

  criarImagem(
    tx: Tx,
    dados: { id: string; pessoaId: string; autorizadaEm: Date; servidorId: string },
  ) {
    return tx.autorizacaoImagem.create({
      data: {
        id: dados.id,
        pessoaId: dados.pessoaId,
        autorizadaEm: dados.autorizadaEm,
        vigente: true,
        registradoPor: dados.servidorId,
      },
    });
  }

  revogarImagem(tx: Tx, id: string, em: Date, servidorId: string) {
    return tx.autorizacaoImagem.update({
      where: { id },
      data: { revogadaEm: em, vigente: null, revogadoPor: servidorId },
    });
  }

  /** Pessoas sem autorização de imagem em aberto (nunca autorizaram ou revogaram). */
  async semImagem(pagina: number, tamanho: number) {
    const where = {
      situacaoCadastro: { not: 'ANONIMIZADO' as const },
      imagens: { none: { vigente: true } },
    };
    const [total, itens] = await Promise.all([
      this.prisma.pessoa.count({ where }),
      this.prisma.pessoa.findMany({
        where,
        select: { id: true, nomeCompleto: true, nomeSocial: true, perfil: true },
        orderBy: [{ nomeCompleto: 'asc' }, { id: 'asc' }],
        skip: (pagina - 1) * tamanho,
        take: tamanho,
      }),
    ]);
    return { total, itens };
  }

  // ── Requisições ──
  requisicao(id: string) {
    return this.prisma.requisicaoDados.findUnique({ where: { id } });
  }

  porProtocolo(numeroProtocolo: string) {
    return this.prisma.requisicaoDados.findUnique({ where: { numeroProtocolo } });
  }

  requisicoesDaPessoa(pessoaId: string) {
    return this.prisma.requisicaoDados.findMany({
      where: { pessoaId },
      orderBy: { registradaEm: 'asc' },
    });
  }

  criarRequisicao(
    tx: Tx,
    dados: {
      id: string;
      pessoaId: string;
      tipo: TipoRequisicaoDados;
      numeroProtocolo: string;
      solicitante: string;
      registradaPor: string;
    },
  ) {
    return tx.requisicaoDados.create({ data: dados });
  }

  async marcarAtendida(tx: Tx, id: string): Promise<void> {
    await tx.requisicaoDados.updateMany({
      where: { id, atendidaEm: null },
      data: { atendidaEm: new Date() },
    });
  }

  // ── Exportação ──
  pessoaParaExportacao(id: string) {
    return this.prisma.pessoa.findUnique({
      where: { id },
      include: {
        termo: true,
        imagens: { orderBy: [{ autorizadaEm: 'asc' }, { criadoEm: 'asc' }] },
        vinculos: { orderBy: { inicio: 'asc' } },
        autorizacoesTitular: { orderBy: { inicio: 'asc' } },
        indicacoes: { include: { autorizacao: true }, orderBy: { indicadaEm: 'asc' } },
      },
    });
  }
}
