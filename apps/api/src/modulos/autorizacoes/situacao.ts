/**
 * Situação de acesso de uma pessoa numa autorização (FR-021, FR-022; research R10).
 * Função pura: recebe fatos e a data de hoje e devolve o resultado. Nada é gravado: a situação
 * nunca fica desatualizada por falta de rotina.
 */

export type SituacaoCodigo =
  | 'SEM_AUTORIZACAO'
  | 'AGUARDANDO_TERMO_RESPONSAVEL'
  | 'CADASTRO_ANONIMIZADO'
  | 'AGUARDANDO_APROVACAO'
  | 'RECUSADA'
  | 'RETIRADA'
  | 'REVOGADA'
  | 'DESCREDENCIADA'
  | 'ENCERRADA'
  | 'AGUARDANDO_ACEITE'
  | 'AGUARDANDO_APROVACAO_GESTOR'
  | 'AGUARDANDO_INICIO'
  | 'SUSPENSA'
  | 'ATIVA';

export interface DecisaoParaSituacao {
  tipo: 'ADVERTENCIA' | 'SUSPENSAO' | 'DESCREDENCIAMENTO' | 'REVOGACAO';
  efeitoInicio: string | null;
  suspensaoDias: number | null;
  /** Só para descredenciamento: recurso resultou em provimento. */
  recursoProvido: boolean;
}

export interface EntradaSituacao {
  /** Data civil de hoje no fuso do coworking (AAAA-MM-DD). */
  hoje: string;
  situacaoCadastro: 'COMPLETO' | 'AGUARDANDO_TERMO_RESPONSAVEL' | 'RECUSADO' | 'ANONIMIZADO';
  /** `null` = a pessoa não está indicada em nenhuma autorização. */
  indicacao: {
    situacaoBase: 'AGUARDANDO_APROVACAO' | 'RECUSADA' | 'APROVADA' | 'RETIRADA';
    retiradaEm: string | null;
  } | null;
  autorizacao: { inicio: string; fim: string; encerradaEm: string | null };
  aceites: {
    situacao: 'VALIDO' | 'AGUARDANDO_APROVACAO_GESTOR' | 'RECUSADO';
    regimentoId: string;
    termoId: string;
  }[];
  /** Versões vigentes hoje do Regimento e do Termo (podem faltar em instalação nova). */
  vigentes: { regimentoId: string; termoId: string } | null;
  decisoes: DecisaoParaSituacao[];
}

export interface Situacao {
  liberado: boolean;
  rotulo: 'Acesso liberado' | 'Sem acesso';
  situacao: SituacaoCodigo;
  motivo: string;
  /** Data em que a situação muda por conta própria (início ou fim de suspensão). */
  mudaEm?: string;
  /** O aceite válido é de versão anterior à vigente; não tira o acesso (FR-020). */
  aceiteAtualizar: boolean;
}

/** Soma dias a uma data civil AAAA-MM-DD, sem depender do fuso da máquina. */
export function somarDias(data: string, dias: number): string {
  const [a, m, d] = data.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
}

/** Dias corridos de `de` até `ate` (AAAA-MM-DD), sem depender do fuso da máquina. */
export function diasEntre(de: string, ate: string): number {
  const ms = (d: string) => {
    const [a, m, dia] = d.split('-').map(Number) as [number, number, number];
    return Date.UTC(a, m - 1, dia);
  };
  return Math.round((ms(ate) - ms(de)) / 86_400_000);
}

const MOTIVOS: Record<SituacaoCodigo, string> = {
  SEM_AUTORIZACAO: 'Sem autorização',
  AGUARDANDO_TERMO_RESPONSAVEL: 'Aguardando o termo do responsável legal',
  CADASTRO_ANONIMIZADO: 'Cadastro anonimizado',
  AGUARDANDO_APROVACAO: 'Aguardando aprovação do Autorizador',
  RECUSADA: 'Indicação recusada',
  RETIRADA: 'Pessoa retirada da autorização',
  REVOGADA: 'Autorização revogada',
  DESCREDENCIADA: 'Pessoa descredenciada',
  ENCERRADA: 'Autorização encerrada',
  AGUARDANDO_ACEITE: 'Aguardando o aceite do Regimento e do Termo',
  AGUARDANDO_APROVACAO_GESTOR: 'Aguardando aprovação do aceite pelo gestor',
  AGUARDANDO_INICIO: 'Autorização ainda não começou',
  SUSPENSA: 'Acesso suspenso',
  ATIVA: 'Autorização ativa',
};

function semAcesso(
  situacao: SituacaoCodigo,
  aceiteAtualizar = false,
  mudaEm?: string,
  motivo?: string,
): Situacao {
  return {
    liberado: false,
    rotulo: 'Sem acesso',
    situacao,
    motivo: motivo ?? MOTIVOS[situacao],
    aceiteAtualizar,
    ...(mudaEm ? { mudaEm } : {}),
  };
}

export function calcularSituacao(e: EntradaSituacao): Situacao {
  // Sem indicação em nenhuma autorização.
  if (!e.indicacao) return semAcesso('SEM_AUTORIZACAO');

  // 1. Cadastro.
  if (e.situacaoCadastro === 'ANONIMIZADO') return semAcesso('CADASTRO_ANONIMIZADO');
  if (e.situacaoCadastro === 'AGUARDANDO_TERMO_RESPONSAVEL') {
    return semAcesso('AGUARDANDO_TERMO_RESPONSAVEL');
  }

  // 2. Decisão sobre a indicação.
  const { situacaoBase, retiradaEm } = e.indicacao;
  if (situacaoBase === 'AGUARDANDO_APROVACAO') return semAcesso('AGUARDANDO_APROVACAO');
  if (situacaoBase === 'RECUSADA') return semAcesso('RECUSADA');
  if (retiradaEm && retiradaEm <= e.hoje) return semAcesso('RETIRADA');

  // 3. Revogação.
  if (
    e.decisoes.some((d) => d.tipo === 'REVOGACAO' && d.efeitoInicio && d.efeitoInicio <= e.hoje)
  ) {
    return semAcesso('REVOGADA');
  }

  // 4. Descredenciamento (recurso provido restabelece).
  if (
    e.decisoes.some(
      (d) =>
        d.tipo === 'DESCREDENCIAMENTO' &&
        d.efeitoInicio &&
        d.efeitoInicio <= e.hoje &&
        !d.recursoProvido,
    )
  ) {
    return semAcesso('DESCREDENCIADA');
  }

  // 5. Encerramento (desistência ou fim da vigência).
  const { inicio, fim, encerradaEm } = e.autorizacao;
  if ((encerradaEm && encerradaEm <= e.hoje) || fim < e.hoje) return semAcesso('ENCERRADA');

  // 6. Aceite. Qualquer versão válida basta; versão antiga só gera o aviso.
  const validos = e.aceites.filter((a) => a.situacao === 'VALIDO');
  if (validos.length === 0) {
    return e.aceites.some((a) => a.situacao === 'AGUARDANDO_APROVACAO_GESTOR')
      ? semAcesso('AGUARDANDO_APROVACAO_GESTOR')
      : semAcesso('AGUARDANDO_ACEITE');
  }
  const aceiteAtualizar =
    e.vigentes !== null &&
    !validos.some(
      (a) => a.regimentoId === e.vigentes!.regimentoId && a.termoId === e.vigentes!.termoId,
    );

  // 7. Ainda não começou.
  if (inicio > e.hoje) return semAcesso('AGUARDANDO_INICIO', aceiteAtualizar, inicio);

  // 8. Suspensão.
  for (const d of e.decisoes) {
    if (d.tipo !== 'SUSPENSAO' || !d.efeitoInicio || !d.suspensaoDias) continue;
    const volta = somarDias(d.efeitoInicio, d.suspensaoDias);
    if (d.efeitoInicio <= e.hoje && e.hoje < volta) {
      return semAcesso(
        'SUSPENSA',
        aceiteAtualizar,
        volta,
        `Acesso suspenso até ${somarDias(volta, -1)}`,
      );
    }
  }

  // 9. Ativa.
  return {
    liberado: true,
    rotulo: 'Acesso liberado',
    situacao: 'ATIVA',
    motivo: MOTIVOS.ATIVA,
    aceiteAtualizar,
  };
}
