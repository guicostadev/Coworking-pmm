import { Injectable } from '@nestjs/common';
import { Prisma } from '../../gerado/prisma/client.js';
import type { Tx } from '../../comum/auditoria/auditoria.service.js';
import { novoId } from '../../comum/ids.js';
import { PrismaService } from '../../comum/prisma/prisma.service.js';
import { paraData } from '../../comum/validacao.js';

const COM_INDICACOES = {
  indicacoes: {
    orderBy: [{ indicadaEm: 'asc' as const }, { id: 'asc' as const }],
    include: { pessoa: { select: { id: true, nomeCompleto: true, nomeSocial: true } } },
  },
};

const INDICACAO_COMPLETA = {
  autorizacao: true,
  pessoa: { select: { id: true, nomeCompleto: true, nomeSocial: true } },
};

export interface AutorizacaoGravar {
  titularPessoaId: string | null;
  titularOrganizacaoId: string | null;
  editalId: string | null;
  modalidadeId: string | null;
  acaoId: string | null;
  inicio: string;
  fim: string;
}

/** Filtro de vagas: por modalidade, por ação ou pelo total do edital. */
export interface FiltroVagas {
  modalidadeId?: string;
  acaoId?: string;
  editalId?: string;
}

/** Único ponto de acesso ao banco para autorizações, indicações e ocupação vigente. */
@Injectable()
export class AutorizacoesRepository {
  constructor(private readonly prisma: PrismaService) {}

  private cliente(tx?: Tx) {
    return tx ?? this.prisma;
  }

  // ── Organização titular (leitura; o cadastro é do módulo de organizações) ──
  // Ficam aqui para este módulo não depender do de organizações: a dependência é de um lado só
  // (organizações → autorizações, no desligamento de vínculo), sem ciclo de módulos.
  async organizacaoExiste(id: string): Promise<boolean> {
    return (
      (await this.prisma.organizacao.findUnique({ where: { id }, select: { id: true } })) !== null
    );
  }

  /** A pessoa tem vínculo em vigor com a organização na data. */
  async pessoaVinculada(organizacaoId: string, pessoaId: string, data: string): Promise<boolean> {
    const d = paraData(data);
    const v = await this.prisma.vinculoOrganizacao.findFirst({
      where: {
        organizacaoId,
        pessoaId,
        inicio: { lte: d },
        OR: [{ fim: null }, { fim: { gte: d } }],
      },
      select: { id: true },
    });
    return v !== null;
  }

  // ── Autorizações ──
  criar(dados: AutorizacaoGravar, servidorId: string, tx: Tx) {
    return tx.autorizacao.create({
      data: {
        id: novoId(),
        ...dados,
        inicio: paraData(dados.inicio),
        fim: paraData(dados.fim),
        criadoPor: servidorId,
        atualizadoPor: servidorId,
      },
      include: COM_INDICACOES,
    });
  }

  porId(id: string, tx?: Tx) {
    return this.cliente(tx).autorizacao.findUnique({ where: { id }, include: COM_INDICACOES });
  }

  // ── Indicações ──
  criarIndicacao(autorizacaoId: string, pessoaId: string, servidorId: string, tx: Tx) {
    return tx.indicacao.create({
      data: {
        id: novoId(),
        autorizacaoId,
        pessoaId,
        indicadaPor: servidorId,
        criadoPor: servidorId,
        atualizadoPor: servidorId,
      },
      include: INDICACAO_COMPLETA,
    });
  }

  indicacaoPorId(id: string, tx?: Tx) {
    return this.cliente(tx).indicacao.findUnique({ where: { id }, include: INDICACAO_COMPLETA });
  }

  indicacaoDaPessoa(autorizacaoId: string, pessoaId: string, tx: Tx) {
    return tx.indicacao.findUnique({
      where: { autorizacaoId_pessoaId: { autorizacaoId, pessoaId } },
    });
  }

  /** Aprova a indicação e passa a contá-la como vaga. */
  aprovar(id: string, servidorId: string, tx: Tx) {
    return tx.indicacao.update({
      where: { id },
      data: {
        situacaoBase: 'APROVADA',
        decididaEm: new Date(),
        decididaPor: servidorId,
        motivoRecusa: null,
        ocupaVaga: true,
        atualizadoPor: servidorId,
      },
      include: INDICACAO_COMPLETA,
    });
  }

  recusar(id: string, motivo: string, servidorId: string, tx: Tx) {
    return tx.indicacao.update({
      where: { id },
      data: {
        situacaoBase: 'RECUSADA',
        decididaEm: new Date(),
        decididaPor: servidorId,
        motivoRecusa: motivo,
        ocupaVaga: false,
        atualizadoPor: servidorId,
      },
      include: INDICACAO_COMPLETA,
    });
  }

  // ── Vagas (FR-018) ──
  /**
   * Trava a linha do edital (ou da ação) até o fim da transação, para que duas aprovações
   * simultâneas na última vaga não passem as duas. Deve ser a primeira instrução da transação:
   * no MySQL o retrato de leitura só nasce na primeira leitura comum, depois da trava.
   */
  async travar(alvo: { editalId: string } | { acaoId: string }, tx: Tx): Promise<void> {
    if ('editalId' in alvo) {
      await tx.$queryRaw(Prisma.sql`SELECT id FROM edital WHERE id = ${alvo.editalId} FOR UPDATE`);
    } else {
      await tx.$queryRaw(Prisma.sql`SELECT id FROM acao WHERE id = ${alvo.acaoId} FOR UPDATE`);
    }
  }

  /**
   * Vagas ocupadas hoje: indicação aprovada que ocupa vaga, não retirada e em autorização que não
   * terminou nem foi encerrada. As datas protegem contra atraso do worker.
   */
  contarVagas(filtro: FiltroVagas, hoje: string, tx: Tx): Promise<number> {
    const h = paraData(hoje);
    return tx.indicacao.count({
      where: {
        ocupaVaga: true,
        OR: [{ retiradaEm: null }, { retiradaEm: { gt: h } }],
        autorizacao: {
          fim: { gte: h },
          AND: [{ OR: [{ encerradaEm: null }, { encerradaEm: { gt: h } }] }],
          ...(filtro.modalidadeId ? { modalidadeId: filtro.modalidadeId } : {}),
          ...(filtro.acaoId ? { acaoId: filtro.acaoId } : {}),
          ...(filtro.editalId ? { editalId: filtro.editalId } : {}),
        },
      },
    });
  }

  // ── Ocupação vigente (FR-019) ──
  ocupacaoDaPessoa(pessoaId: string, tx: Tx) {
    return tx.ocupacaoVigente.findUnique({
      where: { pessoaId },
      include: { indicacao: { include: { autorizacao: true } } },
    });
  }

  criarOcupacao(pessoaId: string, indicacaoId: string, desde: string, tx: Tx) {
    return tx.ocupacaoVigente.create({ data: { pessoaId, indicacaoId, desde: paraData(desde) } });
  }

  removerOcupacao(indicacaoId: string, tx: Tx) {
    return tx.ocupacaoVigente.deleteMany({ where: { indicacaoId } });
  }

  /** Marca como não ocupando vaga as indicações que já deixaram de contar. */
  liberarIndicacao(id: string, tx: Tx) {
    return tx.indicacao.update({ where: { id }, data: { ocupaVaga: false } });
  }

  // ── Desligamento de vínculo (FR-009) ──
  /** Indicações ainda em andamento da pessoa nas autorizações cuja titular é a organização. */
  indicacoesAbertasNaOrganizacao(organizacaoId: string, pessoaId: string, tx: Tx) {
    return tx.indicacao.findMany({
      where: {
        pessoaId,
        situacaoBase: { in: ['AGUARDANDO_APROVACAO', 'APROVADA'] },
        retiradaEm: null,
        autorizacao: { titularOrganizacaoId: organizacaoId },
      },
      include: { autorizacao: true },
    });
  }

  retirar(id: string, data: string, servidorId: string, tx: Tx) {
    return tx.indicacao.update({
      where: { id },
      data: { situacaoBase: 'RETIRADA', retiradaEm: paraData(data), atualizadoPor: servidorId },
    });
  }

  // ── Situação (FR-021, FR-022) ──
  private static readonly PARA_SITUACAO = {
    autorizacao: {
      include: {
        modalidade: { include: { turnos: true } },
        acao: { include: { horarios: true } },
      },
    },
    aceites: true,
  };

  indicacoesParaSituacao(pessoaId: string) {
    return this.prisma.indicacao.findMany({
      where: { pessoaId },
      include: AutorizacoesRepository.PARA_SITUACAO,
    });
  }

  /** Indicações de várias pessoas de uma vez (busca), em lotes para não estourar o `IN`. */
  async indicacoesDasPessoas(pessoaIds: string[]) {
    const lotes: string[][] = [];
    for (let i = 0; i < pessoaIds.length; i += 500) lotes.push(pessoaIds.slice(i, i + 500));
    const partes = await Promise.all(
      lotes.map((lote) =>
        this.prisma.indicacao.findMany({
          where: { pessoaId: { in: lote } },
          include: { autorizacao: true, aceites: true },
        }),
      ),
    );
    return partes.flat();
  }

  /** Situação de cadastro de cada pessoa (entra no passo 1 da situação de acesso). */
  async cadastroDasPessoas(pessoaIds: string[]) {
    const lotes: string[][] = [];
    for (let i = 0; i < pessoaIds.length; i += 500) lotes.push(pessoaIds.slice(i, i + 500));
    const partes = await Promise.all(
      lotes.map((lote) =>
        this.prisma.pessoa.findMany({
          where: { id: { in: lote } },
          select: { id: true, situacaoCadastro: true },
        }),
      ),
    );
    return partes.flat();
  }
}
