import { Injectable } from '@nestjs/common';
import type { Prisma, PrismaClient } from '../../gerado/prisma/client.js';
import { novoId } from '../ids.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { sanitizar } from './sanitizar.js';

/** Cliente de transação do Prisma: a auditoria entra na MESMA transação da alteração. */
export type Tx = Prisma.TransactionClient;

export interface EventoAuditoria {
  /** Quem agiu; `null` com `ator: 'SISTEMA'` para rotinas (worker). */
  servidorId: string | null;
  ator?: 'SERVIDOR' | 'SISTEMA' | 'PESSOA';
  /** Ex.: `pessoa.criar`, `pessoa.ver_ficha_completa`, `dados.exportar`, `retencao.eliminar`. */
  acao: string;
  entidade: string;
  entidadeId?: string | null;
  antes?: unknown;
  depois?: unknown;
  requisicaoId?: string | null;
}

@Injectable()
export class AuditoriaService {
  constructor(private readonly prisma: PrismaService) {}

  /** Grava o evento usando a transação recebida; se ela desfizer, o registro some junto. */
  async registrar(tx: Tx | PrismaClient, evento: EventoAuditoria): Promise<void> {
    await tx.registroAuditoria.create({
      data: {
        id: novoId(),
        servidorId: evento.servidorId,
        ator: evento.ator ?? (evento.servidorId ? 'SERVIDOR' : 'SISTEMA'),
        acao: evento.acao,
        entidade: evento.entidade,
        entidadeId: evento.entidadeId ?? null,
        antes:
          evento.antes === undefined
            ? undefined
            : (sanitizar(evento.antes) as Prisma.InputJsonValue),
        depois:
          evento.depois === undefined
            ? undefined
            : (sanitizar(evento.depois) as Prisma.InputJsonValue),
        requisicaoId: evento.requisicaoId ?? null,
      },
    });
  }

  /**
   * Executa a alteração e a auditoria numa transação só. Use em todo serviço que grava dado:
   *   await auditoria.emTransacao(async (tx, auditar) => { ...; await auditar({...}); });
   */
  async emTransacao<T>(
    trabalho: (tx: Tx, auditar: (e: EventoAuditoria) => Promise<void>) => Promise<T>,
  ): Promise<T> {
    return this.prisma.$transaction(async (tx) => trabalho(tx, (e) => this.registrar(tx, e)));
  }
}
