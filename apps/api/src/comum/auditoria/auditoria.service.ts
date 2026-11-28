import { Injectable } from '@nestjs/common';
import { novoId } from '../ids.js';
import { AuditoriaRepository, type RegistroGravar, type Tx } from './auditoria.repository.js';
import { sanitizar } from './sanitizar.js';

export type { Tx };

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
  constructor(private readonly repositorio: AuditoriaRepository) {}

  /** Grava o evento usando a transação recebida; se ela desfizer, o registro some junto. */
  async registrar(tx: Tx, evento: EventoAuditoria): Promise<void> {
    await this.repositorio.inserir(tx, {
      id: novoId(),
      servidorId: evento.servidorId,
      ator: evento.ator ?? (evento.servidorId ? 'SERVIDOR' : 'SISTEMA'),
      acao: evento.acao,
      entidade: evento.entidade,
      entidadeId: evento.entidadeId ?? null,
      antes:
        evento.antes === undefined
          ? undefined
          : (sanitizar(evento.antes) as RegistroGravar['antes']),
      depois:
        evento.depois === undefined
          ? undefined
          : (sanitizar(evento.depois) as RegistroGravar['depois']),
      requisicaoId: evento.requisicaoId ?? null,
    });
  }

  /**
   * Executa a alteração e a auditoria numa transação só. Use em todo serviço que grava dado:
   *   await auditoria.emTransacao(async (tx, auditar) => { ...; await auditar({...}); });
   */
  async emTransacao<T>(
    trabalho: (tx: Tx, auditar: (e: EventoAuditoria) => Promise<void>) => Promise<T>,
  ): Promise<T> {
    return this.repositorio.transacao(async (tx) => trabalho(tx, (e) => this.registrar(tx, e)));
  }
}
