import { Injectable } from '@nestjs/common';
import type { Prisma, PrismaClient } from '../../gerado/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

/** Cliente de transação do banco: a auditoria entra na MESMA transação da alteração. */
export type Tx = Prisma.TransactionClient;

export interface RegistroGravar {
  id: string;
  servidorId: string | null;
  ator: 'SERVIDOR' | 'SISTEMA' | 'PESSOA';
  acao: string;
  entidade: string;
  entidadeId: string | null;
  antes?: Prisma.InputJsonValue;
  depois?: Prisma.InputJsonValue;
  requisicaoId: string | null;
}

/** Único ponto de acesso ao banco do log de auditoria (a tabela só aceita INSERT e SELECT). */
@Injectable()
export class AuditoriaRepository {
  constructor(private readonly prisma: PrismaService) {}

  async inserir(tx: Tx | PrismaClient, dados: RegistroGravar): Promise<void> {
    await tx.registroAuditoria.create({ data: dados });
  }

  /** Abre a transação em que serviços gravam dados e a auditoria juntos. */
  transacao<T>(trabalho: (tx: Tx) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(async (tx) => trabalho(tx));
  }
}
