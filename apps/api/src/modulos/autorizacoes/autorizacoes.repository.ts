import { Injectable } from '@nestjs/common';
import { Prisma } from '../../gerado/prisma/client.js';
import type { Tx } from '../../comum/auditoria/auditoria.service.js';
import { novoId } from '../../comum/ids.js';
import { PrismaService } from '../../comum/prisma/prisma.service.js';
import { paraData } from '../../comum/validacao.js';

const COM_INDICACOES = {
  titularPessoa: { select: { nomeCompleto: true, nomeSocial: true } },
  titularOrganizacao: { select: { razaoSocial: true } },
  edital: {
    select: {
      numero: true,
      ano: true,
      modalidades: { select: { id: true, nome: true }, orderBy: { nome: 'asc' as const } },
    },
  },
  modalidade: { select: { nome: true } },
  acao: { select: { nome: true } },
  indicacoes: {
    orderBy: [{ indicadaEm: 'asc' as const }, { id: 'asc' as const }],
    include: {
      pessoa: { select: { id: true, nomeCompleto: true, nomeSocial: true } },
      // O último aceite de cada indicação: a tela mostra o que falta (aceite, aprovação do gestor).
      aceites: {
        select: { id: true, forma: true, situacao: true, processoSei: true, motivoRecusa: true },
        orderBy: [{ criadoEm: 'desc' as const }, { id: 'desc' as const }],
        take: 1,
      },
    },
  },
};

/** Filtro de descredenciamento já em efeito em `h` e não revertido em recurso (FR-030). */
const descredenciamentoEmEfeito = (h: Date) => ({
  tipo: 'DESCREDENCIAMENTO' as const,
  efeitoInicio: { lte: h },
  recursos: { none: { recursoResultado: 'PROVIDO' as const } },
});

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
  renovadaDeId?: string | null;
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
        renovadaDeId: dados.renovadaDeId ?? null,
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

  /** Lista para as telas: titular, vínculo (edital e modalidade ou ação) e o estado das indicações. */
  async listar(filtro: { pendentes: boolean; pagina: number; tamanho: number }) {
    const where = filtro.pendentes
      ? {
          encerradaEm: null,
          indicacoes: { some: { situacaoBase: 'AGUARDANDO_APROVACAO' as const } },
        }
      : {};
    const [itens, total] = await Promise.all([
      this.prisma.autorizacao.findMany({
        where,
        orderBy: [{ criadoEm: 'desc' }, { id: 'asc' }],
        skip: (filtro.pagina - 1) * filtro.tamanho,
        take: filtro.tamanho,
        include: {
          titularPessoa: { select: { nomeCompleto: true, nomeSocial: true } },
          titularOrganizacao: { select: { razaoSocial: true } },
          edital: { select: { numero: true, ano: true } },
          modalidade: { select: { nome: true } },
          acao: { select: { nome: true } },
          indicacoes: { select: { situacaoBase: true } },
        },
      }),
      this.prisma.autorizacao.count({ where }),
    ]);
    return { itens, total };
  }

  /** Editais e ações ainda em vigor, com o que é preciso para emitir uma autorização. */
  async opcoesDeEmissao(hoje: string) {
    const h = paraData(hoje);
    const [editais, acoes] = await Promise.all([
      this.prisma.edital.findMany({
        where: { vigenciaFim: { gte: h } },
        orderBy: [{ ano: 'desc' }, { numero: 'asc' }],
        include: {
          programa: { select: { nome: true } },
          modalidades: { orderBy: { nome: 'asc' }, select: { id: true, nome: true, vagas: true } },
        },
      }),
      this.prisma.acao.findMany({
        where: { periodoFim: { gte: h } },
        orderBy: [{ periodoInicio: 'asc' }, { nome: 'asc' }],
        include: { organizacao: { select: { razaoSocial: true } } },
      }),
    ]);
    return { editais, acoes };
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
        // Descredenciada (sem recurso provido) deixa de contar na data de efeito, mesmo antes do worker.
        decisoes: { none: descredenciamentoEmEfeito(h) },
        autorizacao: {
          fim: { gte: h },
          AND: [{ OR: [{ encerradaEm: null }, { encerradaEm: { gt: h } }] }],
          decisoes: { none: { tipo: 'REVOGACAO', efeitoInicio: { lte: h } } },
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

  // ── Mudanças na autorização (US4: FR-023 a FR-027) ──
  /** Autorização com tudo o que as mudanças precisam: indicações, aceites, revisões e renovações. */
  paraMudanca(id: string, tx?: Tx) {
    return this.cliente(tx).autorizacao.findUnique({
      where: { id },
      include: {
        indicacoes: { include: { aceites: true }, orderBy: [{ indicadaEm: 'asc' }, { id: 'asc' }] },
        revisoes: { orderBy: [{ efeitoEm: 'asc' }, { criadoEm: 'asc' }] },
        renovacoes: { select: { id: true } },
      },
    });
  }

  criarRevisao(
    dados: {
      autorizacaoId: string;
      modalidadeAnteriorId: string;
      modalidadeNovaId: string;
      efeitoEm: string;
      motivo: string;
    },
    servidorId: string,
    tx: Tx,
  ) {
    return tx.revisaoModalidade.create({
      data: { id: novoId(), ...dados, efeitoEm: paraData(dados.efeitoEm), aprovadoPor: servidorId },
    });
  }

  definirModalidade(autorizacaoId: string, modalidadeId: string, servidorId: string, tx: Tx) {
    return tx.autorizacao.update({
      where: { id: autorizacaoId },
      data: { modalidadeId, atualizadoPor: servidorId },
    });
  }

  /** Pessoas que ocupam vaga hoje numa autorização (aprovadas e não retiradas até hoje). */
  contarOcupandoNaAutorizacao(autorizacaoId: string, hoje: string, tx: Tx): Promise<number> {
    return tx.indicacao.count({
      where: {
        autorizacaoId,
        ocupaVaga: true,
        OR: [{ retiradaEm: null }, { retiradaEm: { gt: paraData(hoje) } }],
        decisoes: { none: descredenciamentoEmEfeito(paraData(hoje)) },
      },
    });
  }

  /** Cópia aprovada da indicação na autorização renovada (FR-025); a antiga deixa de ocupar vaga. */
  criarIndicacaoRenovada(
    origem: { id: string; pessoaId: string; decididaEm: Date | null; decididaPor: string | null },
    autorizacaoId: string,
    servidorId: string,
    tx: Tx,
  ) {
    return tx.indicacao.create({
      data: {
        id: novoId(),
        autorizacaoId,
        pessoaId: origem.pessoaId,
        indicadaPor: servidorId,
        situacaoBase: 'APROVADA',
        decididaEm: origem.decididaEm ?? new Date(),
        decididaPor: origem.decididaPor ?? servidorId,
        ocupaVaga: true,
        renovadaDeId: origem.id,
        criadoPor: servidorId,
        atualizadoPor: servidorId,
      },
    });
  }

  /** Copia o aceite para a indicação renovada: a pessoa não repete o aceite por renovar. */
  copiarAceite(
    origem: {
      regimentoId: string;
      termoId: string;
      forma: 'ELETRONICO_TERMINAL' | 'ELETRONICO_PORTAL' | 'SEI';
      processoSei: string | null;
      situacao: 'VALIDO' | 'AGUARDANDO_APROVACAO_GESTOR' | 'RECUSADO';
      decididoPor: string | null;
      decididoEm: Date | null;
      responsavelLegalAceite: boolean;
    },
    indicacaoId: string,
    servidorId: string,
    tx: Tx,
  ) {
    return tx.aceite.create({
      data: {
        id: novoId(),
        indicacaoId,
        regimentoId: origem.regimentoId,
        termoId: origem.termoId,
        forma: origem.forma,
        processoSei: origem.processoSei,
        situacao: origem.situacao,
        decididoPor: origem.decididoPor,
        decididoEm: origem.decididoEm,
        responsavelLegalAceite: origem.responsavelLegalAceite,
        criadoPor: servidorId,
        atualizadoPor: servidorId,
      },
    });
  }

  /** A ocupação da pessoa passa da indicação antiga para a nova, sem nunca ficar sem linha. */
  transferirOcupacao(deIndicacaoId: string, paraIndicacaoId: string, tx: Tx) {
    return tx.ocupacaoVigente.updateMany({
      where: { indicacaoId: deIndicacaoId },
      data: { indicacaoId: paraIndicacaoId },
    });
  }

  encerrar(id: string, data: string, motivo: string, servidorId: string, tx: Tx) {
    return tx.autorizacao.update({
      where: { id },
      data: { encerradaEm: paraData(data), motivoEncerramento: motivo, atualizadoPor: servidorId },
    });
  }

  /** A autorização tem revogação por interesse público registrada (qualquer data de efeito). */
  async temRevogacao(autorizacaoId: string, tx: Tx): Promise<boolean> {
    return (
      (await tx.decisaoAdministrativa.count({ where: { autorizacaoId, tipo: 'REVOGACAO' } })) > 0
    );
  }

  /** Indicações da autorização com descredenciamento registrado e não revertido em recurso. */
  async indicacoesDescredenciadas(autorizacaoId: string, tx: Tx): Promise<Set<string>> {
    const linhas = await tx.decisaoAdministrativa.findMany({
      where: {
        tipo: 'DESCREDENCIAMENTO',
        indicacao: { autorizacaoId },
        recursos: { none: { recursoResultado: 'PROVIDO' } },
      },
      select: { indicacaoId: true },
    });
    return new Set(linhas.flatMap((l) => (l.indicacaoId ? [l.indicacaoId] : [])));
  }

  /** Libera as ocupações e as vagas de todas as indicações da autorização. */
  async liberarIndicacoesDaAutorizacao(autorizacaoId: string, tx: Tx): Promise<number> {
    await tx.ocupacaoVigente.deleteMany({ where: { indicacao: { autorizacaoId } } });
    const r = await tx.indicacao.updateMany({
      where: { autorizacaoId, ocupaVaga: true },
      data: { ocupaVaga: false },
    });
    return r.count;
  }

  /** Autorizações que terminam entre hoje e `ate`, sem encerramento nem renovação. */
  aVencer(hoje: string, ate: string) {
    return this.prisma.autorizacao.findMany({
      where: {
        fim: { gte: paraData(hoje), lte: paraData(ate) },
        encerradaEm: null,
        renovacoes: { none: {} },
      },
      orderBy: [{ fim: 'asc' }, { id: 'asc' }],
      include: {
        titularPessoa: { select: { nomeCompleto: true, nomeSocial: true } },
        titularOrganizacao: { select: { razaoSocial: true, nomeFantasia: true } },
        edital: { select: { numero: true, ano: true } },
        modalidade: { select: { nome: true } },
        acao: { select: { nome: true } },
        _count: { select: { indicacoes: { where: { ocupaVaga: true } } } },
      },
    });
  }

  // ── Situação (FR-021, FR-022) ──
  private static readonly PARA_SITUACAO = {
    autorizacao: {
      include: {
        decisoes: { where: { tipo: 'REVOGACAO' as const }, include: { recursos: true } },
        modalidade: { include: { turnos: true } },
        acao: { include: { horarios: true } },
        revisoes: {
          orderBy: [{ efeitoEm: 'asc' as const }, { criadoEm: 'asc' as const }],
          include: {
            modalidadeAnterior: { include: { turnos: true } },
            modalidadeNova: { include: { turnos: true } },
          },
        },
      },
    },
    aceites: true,
    decisoes: { include: { recursos: true } },
  };

  /** Revogações das autorizações da organização e descredenciamentos de quem ela indicou (FR-015). */
  decisoesDaOrganizacao(organizacaoId: string) {
    return this.prisma.autorizacao.findMany({
      where: { titularOrganizacaoId: organizacaoId },
      select: {
        decisoes: { where: { tipo: 'REVOGACAO' as const }, include: { recursos: true } },
        indicacoes: {
          select: {
            decisoes: {
              where: { tipo: 'DESCREDENCIAMENTO' as const },
              include: { recursos: true },
            },
          },
        },
      },
    });
  }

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
          include: {
            autorizacao: {
              include: {
                decisoes: { where: { tipo: 'REVOGACAO' as const }, include: { recursos: true } },
              },
            },
            aceites: true,
            decisoes: { include: { recursos: true } },
          },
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
