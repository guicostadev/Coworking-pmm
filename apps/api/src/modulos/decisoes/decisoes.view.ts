import { deData } from '../../comum/validacao.js';

interface LinhaDecisao {
  id: string;
  tipo: string;
  indicacaoId: string | null;
  autorizacaoId: string | null;
  processoSei: string;
  autoridade: string;
  dataDecisao: Date;
  fundamentacao: string;
  efeitoInicio: Date | null;
  suspensaoDias: number | null;
  intimacaoEm: Date | null;
  protocoladoEm: Date | null;
  recursoDeId: string | null;
  recursoResultado: string | null;
  foraDoPrazo: boolean;
  criadoEm: Date;
}

const iso = (d: Date | null) => (d ? deData(d) : null);

export interface RecursoView {
  id: string;
  decisaoId: string;
  processoSei: string;
  protocoladoEm: string | null;
  resultado: string | null;
  dataResultado: string | null;
  foraDoPrazo: boolean;
  prazoRecursoAte: string | null;
}

export const DecisoesView = {
  recurso(r: LinhaDecisao, prazoRecursoAte: string | null): RecursoView {
    return {
      id: r.id,
      decisaoId: r.recursoDeId ?? '',
      processoSei: r.processoSei,
      protocoladoEm: iso(r.protocoladoEm),
      resultado: r.recursoResultado,
      dataResultado:
        r.recursoResultado && r.recursoResultado !== 'PENDENTE' ? iso(r.dataDecisao) : null,
      foraDoPrazo: r.foraDoPrazo,
      prazoRecursoAte,
    };
  },

  decisao(d: LinhaDecisao & { recursos?: LinhaDecisao[] }, prazoRecursoAte: string | null) {
    const recurso = d.recursos?.[0];
    return {
      id: d.id,
      tipo: d.tipo,
      indicacaoId: d.indicacaoId,
      autorizacaoId: d.autorizacaoId,
      processoSei: d.processoSei,
      autoridade: d.autoridade,
      dataDecisao: iso(d.dataDecisao),
      fundamentacao: d.fundamentacao,
      efeitoInicio: iso(d.efeitoInicio),
      suspensaoDias: d.suspensaoDias,
      intimacaoEm: iso(d.intimacaoEm),
      /** Só no descredenciamento: último dia para recorrer (10 dias úteis, art. 24, § 14). */
      prazoRecursoAte: d.tipo === 'DESCREDENCIAMENTO' ? prazoRecursoAte : null,
      recurso: recurso ? DecisoesView.recurso(recurso, prazoRecursoAte) : null,
      registradaEm: d.criadoEm.toISOString(),
    };
  },
};
