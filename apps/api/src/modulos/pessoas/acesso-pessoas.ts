/**
 * Situação de acesso de uma pessoa, como a busca a mostra (FR-012, FR-022).
 * O cálculo é do módulo de autorizações; este arquivo só define o que as pessoas precisam dele,
 * para o módulo de pessoas não importar o de autorizações (dependência de um lado só).
 */
export interface HistoricoDecisaoResumo {
  tipo: 'DESCREDENCIAMENTO' | 'REVOGACAO';
  dataDecisao: string;
  efeitoInicio: string | null;
  processoSei: string;
  recursoProvido: boolean;
}

export interface SituacaoAcessoResumo {
  codigo: string;
  rotulo: string;
  liberado: boolean;
  aceiteAtualizar: boolean;
  /** Descredenciamentos e revogações do histórico (FR-015): alerta, nunca bloqueio. */
  historico: HistoricoDecisaoResumo[];
}

/** Sem autorização nenhuma: o que a pessoa mostra quando não há indicação. */
export const SEM_AUTORIZACAO: SituacaoAcessoResumo = {
  codigo: 'SEM_AUTORIZACAO',
  rotulo: 'Sem autorização',
  liberado: false,
  aceiteAtualizar: false,
  historico: [],
};

export abstract class AcessoPessoas {
  /** Situação de cada pessoa na data; pessoa sem indicação volta como `SEM_AUTORIZACAO`. */
  abstract situacoes(ids: string[], hoje: string): Promise<Map<string, SituacaoAcessoResumo>>;
}
