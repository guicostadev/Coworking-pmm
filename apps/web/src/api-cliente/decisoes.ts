import { chamarApi } from './index';

export type TipoDecisao = 'ADVERTENCIA' | 'SUSPENSAO' | 'DESCREDENCIAMENTO' | 'REVOGACAO';
export const ROTULO_DECISAO: Record<TipoDecisao, string> = {
  ADVERTENCIA: 'Advertência',
  SUSPENSAO: 'Suspensão',
  DESCREDENCIAMENTO: 'Descredenciamento',
  REVOGACAO: 'Revogação',
};

export interface RecursoDaDecisao {
  id: string;
  decisaoId: string;
  processoSei: string;
  protocoladoEm: string | null;
  resultado: 'PENDENTE' | 'PROVIDO' | 'NAO_PROVIDO' | null;
  dataResultado: string | null;
  foraDoPrazo: boolean;
}
export interface Decisao {
  id: string;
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
  prazoRecursoAte: string | null;
  recurso: RecursoDaDecisao | null;
}

export interface NovaDecisao {
  tipo: TipoDecisao;
  alvo: { indicacaoId?: string; autorizacaoId?: string };
  processoSei?: string;
  autoridade?: string;
  dataDecisao?: string;
  fundamentacao?: string;
  efeitoInicio?: string;
  suspensaoDias?: number;
  intimacaoEm?: string;
}

const post = <T>(caminho: string, corpo: unknown) =>
  chamarApi<T>(caminho, { method: 'POST', body: JSON.stringify(corpo) });

export const decisoesDaPessoa = (pessoaId: string) =>
  chamarApi<Decisao[]>(`/decisoes?${new URLSearchParams({ pessoaId })}`);
export const registrarDecisao = (d: NovaDecisao) => post<Decisao>('/decisoes', d);
export const registrarRecurso = (id: string, c: { processoSei: string; protocoladoEm: string }) =>
  post<{ aviso?: string }>(`/decisoes/${id}/recurso`, c);
export const julgarRecurso = (
  id: string,
  c: {
    resultado: 'PROVIDO' | 'NAO_PROVIDO';
    dataDecisao: string;
    fundamentacao: string;
    autoridade?: string;
  },
) => post<{ restabelecida: boolean }>(`/decisoes/${id}/recurso/resultado`, c);
