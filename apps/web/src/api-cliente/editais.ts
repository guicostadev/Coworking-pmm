import type {
  AcaoEntrada,
  DocumentoNormativoEntrada,
  EditalEntrada,
  ModalidadeEntrada,
  ProgramaEntrada,
} from '@coworking/contratos';
import { chamarApi } from './index';

interface Lista<T> {
  itens: T[];
  total: number;
  pagina: number;
}
export interface Programa {
  id: string;
  nome: string;
  descricao: string | null;
  ativo: boolean;
}
export interface Modalidade {
  id: string;
  nome: string;
  frequenciaMinDias: number;
  cargaHorariaSemanalMin: number;
  turnos: string[];
  vagas: number;
}
export interface Edital {
  id: string;
  programaId: string;
  numero: string;
  ano: number;
  link: string | null;
  vigenciaInicio: string;
  vigenciaFim: string;
  vagasTotal: number;
  vigenciaPadraoMeses: number;
  permiteRenovacao: boolean;
  exigePjRenovacaoPf: boolean;
  idadeMinima: number | null;
  aceitaMenores: boolean;
}
export type EditalDetalhado = Edital & { modalidades: Modalidade[] };
export interface Acao {
  id: string;
  nome: string;
  organizacaoId: string;
  programaId: string | null;
  periodoInicio: string;
  periodoFim: string;
  vagas: number;
  horarios: { diaSemana: number; turno: string }[];
}
export interface DocumentoNormativo {
  id: string;
  tipo: 'REGIMENTO' | 'TERMO_AUTORIZACAO';
  identificacao: string;
  versao: string;
  vigenteDesde: string;
  link: string | null;
  textoHash: string;
}
export interface Instituicao {
  id: string;
  tipo: string;
  razaoSocial: string;
  nomeFantasia: string | null;
}

const corpo = (o: unknown) => JSON.stringify(o);

export const listarProgramas = () => chamarApi<Lista<Programa>>('/programas');
export const criarPrograma = (e: ProgramaEntrada) =>
  chamarApi<Programa>('/programas', { method: 'POST', body: corpo(e) });
export const alterarPrograma = (id: string, e: ProgramaEntrada) =>
  chamarApi<Programa>(`/programas/${id}`, { method: 'PUT', body: corpo(e) });

export const listarEditais = () => chamarApi<Lista<Edital>>('/editais');
export const obterEdital = (id: string) => chamarApi<EditalDetalhado>(`/editais/${id}`);
export const criarEdital = (e: EditalEntrada) =>
  chamarApi<Edital>('/editais', { method: 'POST', body: corpo(e) });
export const alterarEdital = (id: string, e: EditalEntrada) =>
  chamarApi<Edital>(`/editais/${id}`, { method: 'PUT', body: corpo(e) });
export const criarModalidade = (editalId: string, e: ModalidadeEntrada) =>
  chamarApi<Modalidade>(`/editais/${editalId}/modalidades`, { method: 'POST', body: corpo(e) });
export const alterarModalidade = (editalId: string, id: string, e: ModalidadeEntrada) =>
  chamarApi<Modalidade>(`/editais/${editalId}/modalidades/${id}`, {
    method: 'PUT',
    body: corpo(e),
  });

export const listarAcoes = () => chamarApi<Lista<Acao>>('/acoes');
export const criarAcao = (e: AcaoEntrada) =>
  chamarApi<Acao>('/acoes', { method: 'POST', body: corpo(e) });
export const alterarAcao = (id: string, e: AcaoEntrada) =>
  chamarApi<Acao>(`/acoes/${id}`, { method: 'PUT', body: corpo(e) });

export const documentosVigentes = () =>
  chamarApi<{
    REGIMENTO: DocumentoNormativo | null;
    TERMO_AUTORIZACAO: DocumentoNormativo | null;
  }>('/documentos-normativos/vigentes');
export const criarDocumento = (e: DocumentoNormativoEntrada) =>
  chamarApi<DocumentoNormativo>('/documentos-normativos', { method: 'POST', body: corpo(e) });

/** Instituições (só elas podem ter ação); a API lista por busca, então filtramos aqui. */
export const listarInstituicoes = async () => {
  const r = await chamarApi<Lista<Instituicao>>('/organizacoes?tamanho=100');
  return r.itens.filter((o) => o.tipo === 'INSTITUICAO');
};
