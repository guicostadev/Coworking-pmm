import { Injectable } from '@nestjs/common';
import type { Tx } from '../../comum/auditoria/auditoria.service.js';
import { novoId } from '../../comum/ids.js';
import { PrismaService } from '../../comum/prisma/prisma.service.js';

export interface AceiteGravar {
  indicacaoId: string;
  regimentoId: string;
  termoId: string;
  forma: 'ELETRONICO_TERMINAL' | 'SEI';
  situacao: 'VALIDO' | 'AGUARDANDO_APROVACAO_GESTOR';
  processoSei?: string | null;
  codigoConfirmacaoHash?: string | null;
  ipOrigem?: string | null;
  responsavelLegalAceite?: boolean;
}

/** Único ponto de acesso ao banco para aceites e códigos de confirmação (FR-020). */
@Injectable()
export class AceiteRepository {
  constructor(private readonly prisma: PrismaService) {}

  private cliente(tx?: Tx) {
    return tx ?? this.prisma;
  }

  // ── Aceites ──
  /** Aceites das versões informadas que ainda contam: válidos ou aguardando o gestor. */
  aceitesEmAberto(indicacaoId: string, regimentoId: string, termoId: string, tx?: Tx) {
    return this.cliente(tx).aceite.findMany({
      where: {
        indicacaoId,
        regimentoId,
        termoId,
        situacao: { in: ['VALIDO', 'AGUARDANDO_APROVACAO_GESTOR'] },
      },
    });
  }

  criarAceite(dados: AceiteGravar, servidorId: string, tx: Tx) {
    return tx.aceite.create({
      data: {
        id: novoId(),
        indicacaoId: dados.indicacaoId,
        regimentoId: dados.regimentoId,
        termoId: dados.termoId,
        forma: dados.forma,
        situacao: dados.situacao,
        processoSei: dados.processoSei ?? null,
        codigoConfirmacaoHash: dados.codigoConfirmacaoHash ?? null,
        ipOrigem: dados.ipOrigem ?? null,
        responsavelLegalAceite: dados.responsavelLegalAceite ?? false,
        conduzidoPor: servidorId,
        criadoPor: servidorId,
        atualizadoPor: servidorId,
      },
    });
  }

  aceitePorId(id: string, tx?: Tx) {
    return this.cliente(tx).aceite.findUnique({ where: { id } });
  }

  /**
   * Decide o aceite só se ainda estiver pendente; devolve `false` se outra decisão chegou antes
   * (duas decisões simultâneas não passam as duas).
   */
  async decidirPendente(
    id: string,
    dados: { situacao: 'VALIDO' | 'RECUSADO'; motivoRecusa: string | null },
    servidorId: string,
    tx: Tx,
  ): Promise<boolean> {
    const r = await tx.aceite.updateMany({
      where: { id, situacao: 'AGUARDANDO_APROVACAO_GESTOR' },
      data: {
        situacao: dados.situacao,
        motivoRecusa: dados.motivoRecusa,
        decididoPor: servidorId,
        decididoEm: new Date(),
        atualizadoPor: servidorId,
      },
    });
    return r.count === 1;
  }

  // ── Códigos de confirmação ──
  /** Invalida os códigos ainda abertos do e-mail (um pedido novo substitui o anterior). */
  invalidarCodigos(emailDestino: string, tx?: Tx) {
    return this.cliente(tx).codigoConfirmacao.updateMany({
      where: { emailDestino, finalidade: 'ACEITE_TERMINAL', usadoEm: null },
      data: { usadoEm: new Date() },
    });
  }

  criarCodigo(
    dados: { id: string; emailDestino: string; codigoHash: string; expiraEm: Date },
    tx: Tx,
  ) {
    return tx.codigoConfirmacao.create({ data: { ...dados, finalidade: 'ACEITE_TERMINAL' } });
  }

  codigoAberto(emailDestino: string, tx?: Tx) {
    return this.cliente(tx).codigoConfirmacao.findFirst({
      where: { emailDestino, finalidade: 'ACEITE_TERMINAL', usadoEm: null },
      orderBy: [{ criadoEm: 'desc' }, { id: 'desc' }],
    });
  }

  /** Soma uma tentativa errada fora da transação do pedido, para o registro não ser desfeito. */
  somarTentativa(id: string) {
    return this.prisma.codigoConfirmacao.update({
      where: { id },
      data: { tentativas: { increment: 1 } },
    });
  }

  /** Marca o código como usado só se ainda estiver aberto; `false` se alguém usou antes. */
  async consumirCodigo(id: string, tx: Tx): Promise<boolean> {
    const r = await tx.codigoConfirmacao.updateMany({
      where: { id, usadoEm: null },
      data: { usadoEm: new Date() },
    });
    return r.count === 1;
  }
}
