import { chamarApi } from './index';

export interface HistoricoDecisao {
  tipo: 'DESCREDENCIAMENTO' | 'REVOGACAO';
  dataDecisao: string;
  efeitoInicio: string | null;
  processoSei: string;
  recursoProvido: boolean;
}
export interface SituacaoAcesso {
  codigo: string;
  rotulo: string;
  liberado: boolean;
  aceiteAtualizar: boolean;
  historico: HistoricoDecisao[];
}
export interface VinculoDaPessoa {
  id: string;
  organizacaoId: string;
  razaoSocial: string;
  papel: 'RESPONSAVEL' | 'INTEGRANTE';
  inicio: string;
  fim: string | null;
}
export interface Pessoa {
  id: string;
  nome: string;
  nomeCompleto: string;
  nomeSocial: string | null;
  cpfMascarado: string;
  email: string;
  perfil: string;
  projetoNome: string | null;
  projetoDescricao: string | null;
  temFoto: boolean;
  menor: boolean;
  situacaoCadastro: string;
  podeSerIndicada: boolean;
  situacaoAcesso: SituacaoAcesso;
  alertaHistorico: HistoricoDecisao[] | null;
  termoResponsavel: { responsavelNome: string; parentesco: string; registradoEm: string } | null;
  vinculos: VinculoDaPessoa[];
}
export type PessoaCompleta = Pessoa & { cpf: string; nascimento: string; telefone: string };
export interface Pagina<T> {
  itens: T[];
  total: number;
  pagina: number;
}

export const PERFIS: Record<string, string> = {
  EMPREENDEDOR: 'Empreendedor(a)',
  STARTUP: 'Startup',
  AUTONOMO: 'Autônomo(a)',
  ESTUDANTE: 'Estudante',
  PESQUISADOR: 'Pesquisador(a)',
  AGENTE_INOVACAO: 'Agente de inovação',
  ALUNO_ACAO: 'Aluno(a) de ação',
  REPRESENTANTE_INSTITUICAO: 'Representante de instituição',
};

export function listarPessoas(f: {
  busca?: string;
  perfil?: string;
  acesso?: string;
  pagina?: number;
}) {
  const q = new URLSearchParams();
  if (f.busca) q.set('busca', f.busca);
  if (f.perfil) q.set('perfil', f.perfil);
  if (f.acesso) q.set('acesso', f.acesso);
  q.set('pagina', String(f.pagina ?? 1));
  return chamarApi<Pagina<Pessoa>>(`/pessoas?${q.toString()}`);
}
/** O CPF vai no corpo, nunca na URL (FR-014). */
export const buscarPessoaPorCpf = (cpf: string) =>
  chamarApi<Pagina<Pessoa>>('/pessoas/busca', { method: 'POST', body: JSON.stringify({ cpf }) });

export const obterPessoa = (id: string) => chamarApi<Pessoa>(`/pessoas/${id}`);
/** Abertura auditada pelo servidor (`pessoa.ver_ficha_completa`). */
export const obterFichaCompleta = (id: string) =>
  chamarApi<PessoaCompleta>(`/pessoas/${id}?ficha=completa`);

export const criarPessoa = (dados: FormData) =>
  chamarApi<Pessoa>('/pessoas', { method: 'POST', body: dados });
/** Edição de dados cadastrais; o CPF não muda. Multipart, como no cadastro (foto opcional). */
export const atualizarPessoa = (id: string, dados: FormData) =>
  chamarApi<Pessoa>(`/pessoas/${id}`, { method: 'PATCH', body: dados });
export const registrarTermo = (id: string, dados: FormData) =>
  chamarApi<unknown>(`/pessoas/${id}/termo-responsavel`, { method: 'POST', body: dados });
export const urlDaFoto = (id: string) => `/api/v1/pessoas/${id}/foto`;

// ── Organizações ──
export interface VinculoDaOrganizacao {
  id: string;
  pessoaId: string;
  pessoaNome: string;
  papel: 'RESPONSAVEL' | 'INTEGRANTE';
  inicio: string;
  fim: string | null;
}
export interface Organizacao {
  id: string;
  tipo: 'EMPRESA' | 'STARTUP' | 'INSTITUICAO';
  cnpj: string;
  razaoSocial: string;
  nomeFantasia: string | null;
  projetoNome: string | null;
  responsavel: VinculoDaOrganizacao | null;
  vinculos: VinculoDaOrganizacao[];
  /** Só na ficha: revogação ou descredenciamento nas autorizações da organização (FR-015). */
  alertaHistorico?: HistoricoDecisao[] | null;
}
export type OrganizacaoCompleta = Organizacao & {
  email: string | null;
  telefone: string | null;
  projetoDescricao: string | null;
};

export const TIPOS_ORG: Record<Organizacao['tipo'], string> = {
  EMPRESA: 'Empresa',
  STARTUP: 'Startup',
  INSTITUICAO: 'Instituição',
};

export const listarOrganizacoes = (busca?: string, pagina = 1) =>
  chamarApi<Pagina<Organizacao>>(
    `/organizacoes?${new URLSearchParams({ ...(busca ? { busca } : {}), pagina: String(pagina) })}`,
  );
export const obterOrganizacao = (id: string) => chamarApi<Organizacao>(`/organizacoes/${id}`);
/** Abertura auditada pelo servidor, como a ficha completa da pessoa. */
export const obterOrganizacaoCompleta = (id: string) =>
  chamarApi<OrganizacaoCompleta>(`/organizacoes/${id}?ficha=completa`);
export const atualizarOrganizacao = (id: string, corpo: Record<string, string | undefined>) =>
  chamarApi<Organizacao>(`/organizacoes/${id}`, { method: 'PATCH', body: JSON.stringify(corpo) });
export const criarOrganizacao = (corpo: Record<string, string | undefined>) =>
  chamarApi<Organizacao>('/organizacoes', { method: 'POST', body: JSON.stringify(corpo) });
export const vincularPessoa = (id: string, pessoaId: string, papel: 'RESPONSAVEL' | 'INTEGRANTE') =>
  chamarApi<unknown>(`/organizacoes/${id}/vinculos`, {
    method: 'POST',
    body: JSON.stringify({ pessoaId, papel }),
  });
export const desligarVinculo = (id: string, vinculoId: string) =>
  chamarApi<unknown>(`/organizacoes/${id}/vinculos/${vinculoId}/desligamento`, {
    method: 'POST',
    body: '{}',
  });
