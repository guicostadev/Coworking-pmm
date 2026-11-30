import { obterAutorizacao, situacaoDaPessoa } from '../api-cliente/autorizacoes';
import { decisoesDaPessoa, type Decisao } from '../api-cliente/decisoes';
import { obterPessoa, type Pessoa } from '../api-cliente/pessoas';
import { brData } from '../pessoas/SituacaoDeAcesso';

export interface ContextoDaPessoa {
  pessoa: Pessoa;
  autorizacaoId: string | null;
  indicacaoId: string | null;
  decisoes: Decisao[];
}

/** Reúne o que as telas de decisões precisam saber de uma pessoa: situação, indicação e histórico. */
export async function carregarContexto(pessoaId: string): Promise<ContextoDaPessoa> {
  const [pessoa, situacao, decisoes] = await Promise.all([
    obterPessoa(pessoaId),
    situacaoDaPessoa(pessoaId),
    decisoesDaPessoa(pessoaId),
  ]);
  let indicacaoId: string | null = null;
  if (situacao.autorizacaoId) {
    const a = await obterAutorizacao(situacao.autorizacaoId);
    indicacaoId = a.indicacoes.find((i) => i.pessoaId === pessoaId)?.id ?? null;
  }
  return { pessoa, autorizacaoId: situacao.autorizacaoId ?? null, indicacaoId, decisoes };
}

export function resumoDoRecurso(d: Decisao): string {
  if (!d.recurso) return d.prazoRecursoAte ? `Recurso até ${brData(d.prazoRecursoAte)}` : '—';
  const r = d.recurso;
  const base = `Recurso protocolado em ${r.protocoladoEm ? brData(r.protocoladoEm) : '—'}${r.foraDoPrazo ? ' (fora do prazo)' : ''}`;
  if (r.resultado === 'PROVIDO') return `${base}: provido`;
  if (r.resultado === 'NAO_PROVIDO') return `${base}: não provido`;
  return `${base}: aguardando julgamento`;
}
