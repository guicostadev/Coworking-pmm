import { chamarApi } from './index';
import type { Pagina } from './pessoas';

export interface ResumoAutorizacao {
  id: string;
  titularTipo: 'PESSOA' | 'ORGANIZACAO';
  titularNome: string;
  vinculo: { tipo: 'EDITAL' | 'ACAO'; rotulo: string };
  inicio: string;
  fim: string;
  encerradaEm: string | null;
  indicacoesPendentes: number;
  indicacoesTotal: number;
}
export interface Indicacao {
  id: string;
  autorizacaoId: string;
  pessoaId: string;
  pessoaNome: string;
  situacaoBase: 'AGUARDANDO_APROVACAO' | 'RECUSADA' | 'APROVADA' | 'RETIRADA';
  motivoRecusa: string | null;
  retiradaEm: string | null;
  ocupaVaga: boolean;
  /** Último aceite da indicação; só vem no detalhe da autorização. */
  aceite?: AceiteResumo | null;
}
export interface AceiteResumo {
  id: string;
  forma: 'ELETRONICO_TERMINAL' | 'ELETRONICO_PORTAL' | 'SEI';
  situacao: 'VALIDO' | 'AGUARDANDO_APROVACAO_GESTOR' | 'RECUSADO';
  processoSei: string | null;
  motivoRecusa: string | null;
}
export interface Autorizacao {
  id: string;
  titular: { pessoaId: string | null; organizacaoId: string | null };
  titularTipo: 'PESSOA' | 'ORGANIZACAO';
  titularNome: string;
  vinculoRotulo: string;
  /** Modalidades do edital (vazio em autorização de ação). */
  modalidadesDoEdital: { id: string; nome: string }[];
  inicio: string;
  fim: string;
  encerradaEm: string | null;
  indicacoes: Indicacao[];
}
export interface OpcoesDeEmissao {
  editais: {
    id: string;
    numero: string;
    ano: number;
    programa: string;
    vigenciaInicio: string;
    vigenciaFim: string;
    modalidades: { id: string; nome: string; vagas: number }[];
  }[];
  acoes: {
    id: string;
    nome: string;
    instituicao: string;
    periodoInicio: string;
    periodoFim: string;
  }[];
}
export interface SituacaoDaRecepcao {
  pessoa: { id: string; nome: string; cpfMascarado: string; perfil: string };
  foto: string | null;
  autorizacaoId?: string | null;
  liberado: boolean;
  rotulo: string;
  motivo?: string | null;
  mudaEm?: string | null;
  aceiteAtualizar: boolean;
  modalidade: { id: string; nome: string } | null;
  acao: { id: string; nome: string } | null;
  turnos: string[];
  horarios: { diaSemana: number; turno: string }[];
  vigencia: { inicio: string; fim: string } | null;
}

export const listarAutorizacoes = (pendentes: boolean, pagina = 1) =>
  chamarApi<Pagina<ResumoAutorizacao>>(`/autorizacoes?pendentes=${pendentes}&pagina=${pagina}`);
export const obterAutorizacao = (id: string) => chamarApi<Autorizacao>(`/autorizacoes/${id}`);
export const opcoesDeEmissao = () => chamarApi<OpcoesDeEmissao>('/autorizacoes/opcoes');
export const emitirAutorizacao = (corpo: {
  titular: { pessoaId?: string; organizacaoId?: string };
  vinculo: { editalId?: string; modalidadeId?: string; acaoId?: string };
  inicio?: string;
  fim?: string;
}) => chamarApi<Autorizacao>('/autorizacoes', { method: 'POST', body: JSON.stringify(corpo) });
export const indicarPessoa = (autorizacaoId: string, pessoaId: string) =>
  chamarApi<Indicacao>(`/autorizacoes/${autorizacaoId}/indicacoes`, {
    method: 'POST',
    body: JSON.stringify({ pessoaId }),
  });
export const decidirIndicacao = (id: string, decisao: 'APROVAR' | 'RECUSAR', motivo?: string) =>
  chamarApi<Indicacao>(`/indicacoes/${id}/decisao`, {
    method: 'POST',
    body: JSON.stringify({ decisao, motivo }),
  });

export const situacaoDaPessoa = (id: string) =>
  chamarApi<SituacaoDaRecepcao>(`/pessoas/${id}/situacao`);
/** O CPF vai no corpo, nunca na URL (FR-014). */
export const situacaoPorCpf = (cpf: string) =>
  chamarApi<SituacaoDaRecepcao>('/situacao/por-cpf', {
    method: 'POST',
    body: JSON.stringify({ cpf }),
  });

export const ROTULO_INDICACAO: Record<Indicacao['situacaoBase'], string> = {
  AGUARDANDO_APROVACAO: 'Aguardando aprovação',
  APROVADA: 'Aprovada',
  RECUSADA: 'Recusada',
  RETIRADA: 'Retirada',
};

// ───────── Aceite no terminal (FR-020) ─────────
export interface DocumentoNormativo {
  id: string;
  identificacao: string;
  versao: string;
  vigenteDesde: string;
  link: string | null;
}
export interface InicioDoAceite {
  indicacaoId: string;
  regimento: DocumentoNormativo;
  termo: DocumentoNormativo;
  textoHash: string;
  expiraEm: string;
}
export const iniciarAceiteTerminal = (indicacaoId: string) =>
  chamarApi<InicioDoAceite>(`/indicacoes/${indicacaoId}/aceite-terminal/inicio`, {
    method: 'POST',
  });
export const confirmarAceiteTerminal = (
  indicacaoId: string,
  corpo: { codigo: string; textoHash: string; responsavelLegalConfirmou?: boolean },
) =>
  chamarApi<{ id: string; situacao: string }>(
    `/indicacoes/${indicacaoId}/aceite-terminal/confirmacao`,
    { method: 'POST', body: JSON.stringify(corpo) },
  );

// ───────── Aceite via SEI (FR-020) ─────────
export const registrarAceiteSei = (indicacaoId: string, processoSei: string) =>
  chamarApi<AceiteResumo & { id: string }>(`/indicacoes/${indicacaoId}/aceite-sei`, {
    method: 'POST',
    body: JSON.stringify({ processoSei }),
  });
export const decidirAceiteSei = (
  aceiteId: string,
  decisao: 'APROVAR' | 'RECUSAR',
  motivo?: string,
) =>
  chamarApi<AceiteResumo>(`/aceites/${aceiteId}/decisao`, {
    method: 'POST',
    body: JSON.stringify({ decisao, motivo }),
  });

// ───────── Vigência e mudanças (US4) ─────────
export interface AutorizacaoAVencer {
  autorizacaoId: string;
  titular: { tipo: 'PESSOA' | 'ORGANIZACAO'; nome: string };
  edital: string | null;
  vinculo: string | null;
  inicio: string;
  fim: string;
  diasRestantes: number;
  pessoasAprovadas: number;
}
export const autorizacoesAVencer = (dias = 30) =>
  chamarApi<AutorizacaoAVencer[]>(`/autorizacoes/a-vencer?dias=${dias}`);

const enviar = (caminho: string, corpo: unknown) =>
  chamarApi<unknown>(caminho, { method: 'POST', body: JSON.stringify(corpo) });
export const revisarModalidade = (
  id: string,
  c: { modalidadeNovaId: string; efeitoEm: string; motivo: string },
) => enviar(`/autorizacoes/${id}/revisao-modalidade`, c);
export const renovarAutorizacao = (id: string, c: { novoFim: string; titularPjId?: string }) =>
  chamarApi<{ id: string }>(`/autorizacoes/${id}/renovacao`, {
    method: 'POST',
    body: JSON.stringify(c),
  });
export const substituirPessoa = (
  indicacaoId: string,
  c: { dataSaida: string; pessoaEntraId: string },
) => enviar(`/indicacoes/${indicacaoId}/substituicao`, c);
export const registrarDesistencia = (id: string, c: { data: string; motivo: string }) =>
  enviar(`/autorizacoes/${id}/desistencia`, c);
