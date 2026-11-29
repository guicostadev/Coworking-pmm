import { deData } from '../../comum/validacao.js';

interface Imagem {
  id: string;
  autorizadaEm: Date;
  revogadaEm: Date | null;
}

export interface ImagemView {
  id: string;
  autorizadaEm: string;
  revogadaEm: string | null;
}

export interface RequisicaoView {
  requisicaoId: string;
  pessoaId: string;
  tipo: string;
  protocolo: string;
  solicitante: string;
  registradaEm: string;
  atendidaEm: string | null;
}

export const LgpdView = {
  imagem(i: Imagem): ImagemView {
    return {
      id: i.id,
      autorizadaEm: deData(i.autorizadaEm),
      revogadaEm: i.revogadaEm ? deData(i.revogadaEm) : null,
    };
  },

  requisicao(r: {
    id: string;
    pessoaId: string;
    tipo: string;
    numeroProtocolo: string;
    solicitante: string;
    registradaEm: Date;
    atendidaEm: Date | null;
  }): RequisicaoView {
    return {
      requisicaoId: r.id,
      pessoaId: r.pessoaId,
      tipo: r.tipo,
      protocolo: r.numeroProtocolo,
      solicitante: r.solicitante,
      registradaEm: r.registradaEm.toISOString(),
      atendidaEm: r.atendidaEm?.toISOString() ?? null,
    };
  },
};
