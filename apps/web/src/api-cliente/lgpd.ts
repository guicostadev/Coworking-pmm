import type { NovaRequisicao, RegraRetencaoEntrada, TipoRetencao } from '@coworking/contratos';
import { chamarApi } from './index';

export interface ImagemDaPessoa {
  vigente: { id: string; autorizadaEm: string; revogadaEm: string | null } | null;
  historico: { id: string; autorizadaEm: string; revogadaEm: string | null }[];
}
export interface Requisicao {
  requisicaoId: string;
  pessoaId: string;
  tipo: string;
  protocolo: string;
  solicitante: string;
  registradaEm: string;
  atendidaEm: string | null;
}
export interface RegraDeRetencao {
  tipo: TipoRetencao;
  prazoDias: number;
  referencia: string;
  atualizadoEm: string;
}

export const ROTULO_REQUISICAO: Record<string, string> = {
  ACESSO: 'Acesso aos dados',
  CORRECAO: 'Correção',
  PORTABILIDADE: 'Portabilidade',
  TERCEIRO: 'Solicitação de terceiro',
};
export const ROTULO_RETENCAO: Record<TipoRetencao, string> = {
  CADASTRO_RECUSADO_OU_INCOMPLETO: 'Cadastro recusado ou incompleto',
  MENOR_AGUARDANDO_TERMO: 'Menor aguardando o termo do responsável',
  TERMO_RESPONSAVEL: 'Termo do responsável legal',
  FOTO_ROSTO: 'Foto do rosto',
  LOG_AUDITORIA: 'Log de auditoria (eliminação adiada)',
};

const enviar = <T>(metodo: string, caminho: string, corpo?: unknown) =>
  chamarApi<T>(caminho, {
    method: metodo,
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });

export const imagemDaPessoa = (id: string) =>
  chamarApi<ImagemDaPessoa>(`/pessoas/${id}/autorizacao-imagem`);
export const autorizarImagem = (id: string, data: string) =>
  enviar('POST', `/pessoas/${id}/autorizacao-imagem`, { data });
export const revogarImagem = (id: string) => enviar('DELETE', `/pessoas/${id}/autorizacao-imagem`);
export const naoAutorizamImagem = (pagina = 1) =>
  chamarApi<{
    itens: { id: string; nome: string; perfil: string }[];
    total: number;
    pagina: number;
  }>(`/lgpd/imagem/nao-autorizam?pagina=${pagina}`);

export const requisicoesDaPessoa = (pessoaId: string) =>
  chamarApi<Requisicao[]>(`/requisicoes-dados?${new URLSearchParams({ pessoaId })}`);
export const registrarRequisicao = (d: NovaRequisicao) =>
  enviar<Requisicao>('POST', '/requisicoes-dados', d);
export const exportarDados = (pessoaId: string, requisicaoId: string) =>
  chamarApi<Record<string, unknown>>(
    `/pessoas/${pessoaId}/exportacao?${new URLSearchParams({ requisicao: requisicaoId })}`,
  );

export const regrasDeRetencao = () => chamarApi<RegraDeRetencao[]>('/retencao/regras');
export const salvarRegra = (tipo: TipoRetencao, d: RegraRetencaoEntrada) =>
  enviar<RegraDeRetencao>('PUT', `/retencao/regras/${tipo}`, d);
