import { Injectable } from '@nestjs/common';
import type { Tx } from '../../comum/auditoria/auditoria.service.js';
import { novoId } from '../../comum/ids.js';
import { PrismaService } from '../../comum/prisma/prisma.service.js';
import { paraData } from '../../comum/validacao.js';
import type { ResultadoRecurso, TipoDecisao } from '../../gerado/prisma/client.js';

const COM_RECURSOS = { recursos: { orderBy: { criadoEm: 'asc' as const } } };

export interface NovaDecisao {
  tipo: TipoDecisao;
  indicacaoId: string | null;
  autorizacaoId: string | null;
  processoSei: string;
  autoridade: string;
  dataDecisao: string;
  fundamentacao: string;
  efeitoInicio: string | null;
  suspensaoDias: number | null;
  intimacaoEm: string | null;
  protocoladoEm?: string | null;
  recursoDeId?: string | null;
  recursoResultado?: ResultadoRecurso | null;
  foraDoPrazo?: boolean;
}

/** Único ponto de acesso ao banco para decisões administrativas (US5). */
@Injectable()
export class DecisoesRepository {
  constructor(private readonly prisma: PrismaService) {}

  // ── Leitura ──
  porId(id: string, tx?: Tx) {
    return (tx ?? this.prisma).decisaoAdministrativa.findUnique({
      where: { id },
      include: COM_RECURSOS,
    });
  }

  indicacao(id: string, tx: Tx) {
    return tx.indicacao.findUnique({
      where: { id },
      include: { autorizacao: true, ocupacao: true },
    });
  }

  autorizacao(id: string, tx: Tx) {
    return tx.autorizacao.findUnique({ where: { id } });
  }

  /** Decisões sobre a pessoa (suas indicações) e revogações das autorizações em que ela está. */
  daPessoa(pessoaId: string) {
    return this.prisma.decisaoAdministrativa.findMany({
      where: {
        tipo: { not: 'RECURSO' },
        OR: [{ indicacao: { pessoaId } }, { autorizacao: { indicacoes: { some: { pessoaId } } } }],
      },
      include: COM_RECURSOS,
      orderBy: [{ dataDecisao: 'asc' }, { criadoEm: 'asc' }],
    });
  }

  daAutorizacao(autorizacaoId: string) {
    return this.prisma.decisaoAdministrativa.findMany({
      where: {
        tipo: { not: 'RECURSO' },
        OR: [{ autorizacaoId }, { indicacao: { autorizacaoId } }],
      },
      include: COM_RECURSOS,
      orderBy: [{ dataDecisao: 'asc' }, { criadoEm: 'asc' }],
    });
  }

  // ── Escrita ──
  criar(tx: Tx, dados: NovaDecisao, servidorId: string) {
    return tx.decisaoAdministrativa.create({
      data: {
        id: novoId(),
        tipo: dados.tipo,
        indicacaoId: dados.indicacaoId,
        autorizacaoId: dados.autorizacaoId,
        processoSei: dados.processoSei,
        autoridade: dados.autoridade,
        dataDecisao: paraData(dados.dataDecisao),
        fundamentacao: dados.fundamentacao,
        efeitoInicio: dados.efeitoInicio ? paraData(dados.efeitoInicio) : null,
        suspensaoDias: dados.suspensaoDias,
        intimacaoEm: dados.intimacaoEm ? paraData(dados.intimacaoEm) : null,
        protocoladoEm: dados.protocoladoEm ? paraData(dados.protocoladoEm) : null,
        recursoDeId: dados.recursoDeId ?? null,
        recursoResultado: dados.recursoResultado ?? null,
        foraDoPrazo: dados.foraDoPrazo ?? false,
        criadoPor: servidorId,
        atualizadoPor: servidorId,
      },
      include: COM_RECURSOS,
    });
  }

  julgarRecurso(
    tx: Tx,
    id: string,
    dados: {
      resultado: 'PROVIDO' | 'NAO_PROVIDO';
      dataDecisao: string;
      fundamentacao: string;
      autoridade?: string;
    },
    servidorId: string,
  ) {
    return tx.decisaoAdministrativa.update({
      where: { id },
      data: {
        recursoResultado: dados.resultado,
        dataDecisao: paraData(dados.dataDecisao),
        fundamentacao: dados.fundamentacao,
        ...(dados.autoridade ? { autoridade: dados.autoridade } : {}),
        atualizadoPor: servidorId,
      },
    });
  }

  // ── Efeitos em ocupação e vaga (mesma transação da decisão) ──
  async liberarIndicacao(tx: Tx, indicacaoId: string): Promise<void> {
    await tx.ocupacaoVigente.deleteMany({ where: { indicacaoId } });
    await tx.indicacao.update({ where: { id: indicacaoId }, data: { ocupaVaga: false } });
  }

  async liberarAutorizacao(tx: Tx, autorizacaoId: string): Promise<void> {
    await tx.ocupacaoVigente.deleteMany({ where: { indicacao: { autorizacaoId } } });
    await tx.indicacao.updateMany({
      where: { autorizacaoId, ocupaVaga: true },
      data: { ocupaVaga: false },
    });
  }

  /** Revogação registrada para a autorização (qualquer data de efeito até `hoje`). */
  async revogadaAte(tx: Tx, autorizacaoId: string, hoje: string): Promise<boolean> {
    return (
      (await tx.decisaoAdministrativa.count({
        where: { autorizacaoId, tipo: 'REVOGACAO', efeitoInicio: { lte: paraData(hoje) } },
      })) > 0
    );
  }

  /** Outra indicação da pessoa que ocupa a vaga dela (uma autorização vigente por vez, FR-019). */
  outraOcupacao(tx: Tx, pessoaId: string, indicacaoId: string) {
    return tx.ocupacaoVigente.findFirst({ where: { pessoaId, NOT: { indicacaoId } } });
  }

  /** Devolve a vaga e a ocupação de quem teve o descredenciamento revertido. */
  async restaurarIndicacao(
    tx: Tx,
    pessoaId: string,
    indicacaoId: string,
    hoje: string,
  ): Promise<void> {
    await tx.indicacao.update({ where: { id: indicacaoId }, data: { ocupaVaga: true } });
    const existe = await tx.ocupacaoVigente.findUnique({ where: { pessoaId } });
    if (!existe) {
      await tx.ocupacaoVigente.create({
        data: { pessoaId, indicacaoId, desde: paraData(hoje) },
      });
    }
  }
}
