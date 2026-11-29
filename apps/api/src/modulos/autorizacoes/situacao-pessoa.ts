import { deData } from '../../comum/validacao.js';
import {
  type DecisaoParaSituacao,
  type EntradaSituacao,
  type Situacao,
  calcularSituacao,
} from './situacao.js';

/** Decisão administrativa como vem do banco, com os recursos que apontam para ela (FR-028 a FR-032). */
export interface DecisaoRegistrada {
  tipo: 'ADVERTENCIA' | 'SUSPENSAO' | 'DESCREDENCIAMENTO' | 'RECURSO' | 'REVOGACAO';
  dataDecisao: Date;
  efeitoInicio: Date | null;
  suspensaoDias: number | null;
  processoSei: string;
  recursos: { recursoResultado: 'PROVIDO' | 'NAO_PROVIDO' | 'PENDENTE' | null }[];
}

/** Alerta de histórico (FR-015): descredenciamento ou revogação, sem bloquear nada. */
export interface HistoricoDecisao {
  tipo: 'DESCREDENCIAMENTO' | 'REVOGACAO';
  dataDecisao: string;
  efeitoInicio: string | null;
  processoSei: string;
  /** Descredenciamento revertido em recurso: fica no histórico, marcado. */
  recursoProvido: boolean;
}

const provido = (d: DecisaoRegistrada) => d.recursos.some((r) => r.recursoResultado === 'PROVIDO');

/** O que `calcularSituacao` usa das decisões da indicação e da autorização (passos 3, 4 e 8). */
export function decisoesParaSituacao(
  daIndicacao: DecisaoRegistrada[],
  daAutorizacao: DecisaoRegistrada[],
): DecisaoParaSituacao[] {
  return [...daIndicacao, ...daAutorizacao]
    .filter(
      (d): d is DecisaoRegistrada & { tipo: DecisaoParaSituacao['tipo'] } => d.tipo !== 'RECURSO',
    )
    .map((d) => ({
      tipo: d.tipo,
      efeitoInicio: d.efeitoInicio ? deData(d.efeitoInicio) : null,
      suspensaoDias: d.suspensaoDias,
      recursoProvido: d.tipo === 'DESCREDENCIAMENTO' && provido(d),
    }));
}

/** Descredenciamentos das indicações e revogações das autorizações da pessoa. */
export function historicoDeDecisoes(
  indicacoes: { decisoes: DecisaoRegistrada[]; autorizacao: { decisoes: DecisaoRegistrada[] } }[],
): HistoricoDecisao[] {
  const itens = new Map<string, HistoricoDecisao & { id: string }>();
  const juntar = (d: DecisaoRegistrada & { id?: string }, tipo: HistoricoDecisao['tipo']) => {
    const chave = `${tipo}:${deData(d.dataDecisao)}:${d.processoSei}`;
    itens.set(chave, {
      id: chave,
      tipo,
      dataDecisao: deData(d.dataDecisao),
      efeitoInicio: d.efeitoInicio ? deData(d.efeitoInicio) : null,
      processoSei: d.processoSei,
      recursoProvido: tipo === 'DESCREDENCIAMENTO' && provido(d),
    });
  };
  for (const i of indicacoes) {
    for (const d of i.decisoes) if (d.tipo === 'DESCREDENCIAMENTO') juntar(d, 'DESCREDENCIAMENTO');
    for (const d of i.autorizacao.decisoes) if (d.tipo === 'REVOGACAO') juntar(d, 'REVOGACAO');
  }
  return [...itens.values()]
    .sort((a, b) => a.dataDecisao.localeCompare(b.dataDecisao))
    .map(({ id: _id, ...resto }) => resto);
}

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
  A extends { fim: Date; inicio: Date; encerradaEm: Date | null; decisoes: DecisaoRegistrada[] },
> {
  situacaoBase: SituacaoBase;
  retiradaEm: Date | null;
  autorizacao: A;
  aceites: EntradaSituacao['aceites'];
  decisoes: DecisaoRegistrada[];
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
  A extends { fim: Date; inicio: Date; encerradaEm: Date | null; decisoes: DecisaoRegistrada[] },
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
      decisoes: decisoesParaSituacao(i.decisoes, i.autorizacao.decisoes),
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
