import { deData } from '../../comum/validacao.js';
import { type EntradaSituacao, type Situacao, calcularSituacao } from './situacao.js';

/** Quanto mais alto, mais relevante para quem consulta: liberada, em andamento, depois o resto. */
function relevancia(s: Situacao): number {
  if (s.liberado) return 3;
  const emAndamento = [
    'AGUARDANDO_APROVACAO',
    'AGUARDANDO_ACEITE',
    'AGUARDANDO_APROVACAO_GESTOR',
    'AGUARDANDO_INICIO',
    'SUSPENSA',
  ];
  return emAndamento.includes(s.situacao) ? 2 : 1;
}

type SituacaoBase = NonNullable<EntradaSituacao['indicacao']>['situacaoBase'];

/** O que `calcularSituacao` precisa de cada indicação da pessoa. */
export interface IndicacaoParaEscolha<
  A extends { fim: Date; inicio: Date; encerradaEm: Date | null },
> {
  situacaoBase: SituacaoBase;
  retiradaEm: Date | null;
  autorizacao: A;
  aceites: EntradaSituacao['aceites'];
}

export interface VigentesIds {
  regimentoId: string;
  termoId: string;
}

/**
 * Entre as indicações da pessoa, escolhe a que melhor a descreve hoje (liberada, depois em
 * andamento, depois a de fim mais recente) e devolve a situação dela. Sem indicação: "Sem
 * autorização". Usada pela consulta da recepção e pela busca.
 */
export function escolherSituacao<
  A extends { fim: Date; inicio: Date; encerradaEm: Date | null },
  I extends IndicacaoParaEscolha<A>,
>(entrada: {
  hoje: string;
  situacaoCadastro: EntradaSituacao['situacaoCadastro'];
  indicacoes: I[];
  vigentes: VigentesIds | null;
}): { situacao: Situacao; escolhida: I | null } {
  const { hoje, situacaoCadastro, vigentes } = entrada;
  const calculadas = entrada.indicacoes.map((i) => ({
    i,
    situacao: calcularSituacao({
      hoje,
      situacaoCadastro,
      indicacao: {
        situacaoBase: i.situacaoBase,
        retiradaEm: i.retiradaEm ? deData(i.retiradaEm) : null,
      },
      autorizacao: {
        inicio: deData(i.autorizacao.inicio),
        fim: deData(i.autorizacao.fim),
        encerradaEm: i.autorizacao.encerradaEm ? deData(i.autorizacao.encerradaEm) : null,
      },
      aceites: i.aceites.map((a) => ({
        situacao: a.situacao,
        regimentoId: a.regimentoId,
        termoId: a.termoId,
      })),
      vigentes,
      // Decisões administrativas entram com a US5.
      decisoes: [],
    }),
  }));
  calculadas.sort(
    (a, b) =>
      relevancia(b.situacao) - relevancia(a.situacao) ||
      deData(b.i.autorizacao.fim).localeCompare(deData(a.i.autorizacao.fim)),
  );
  const escolhida = calculadas[0];
  if (escolhida) return { situacao: escolhida.situacao, escolhida: escolhida.i };
  return {
    situacao: calcularSituacao({
      hoje,
      situacaoCadastro,
      indicacao: null,
      autorizacao: { inicio: hoje, fim: hoje, encerradaEm: null },
      aceites: [],
      vigentes,
      decisoes: [],
    }),
    escolhida: null,
  };
}
