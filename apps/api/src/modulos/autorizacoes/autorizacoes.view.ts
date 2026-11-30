import { deData } from '../../comum/validacao.js';

/** Camada de apresentação (View) de autorizações e indicações. */

interface PessoaResumo {
  id: string;
  nomeCompleto: string;
  nomeSocial: string | null;
}

interface IndicacaoModelo {
  id: string;
  autorizacaoId: string;
  pessoaId: string;
  situacaoBase: string;
  motivoRecusa: string | null;
  retiradaEm: Date | null;
  ocupaVaga: boolean;
  indicadaEm: Date;
  decididaEm: Date | null;
  pessoa: PessoaResumo;
  aceites?: {
    id: string;
    forma: string;
    situacao: string;
    processoSei: string | null;
    motivoRecusa: string | null;
  }[];
}

interface AutorizacaoModelo {
  id: string;
  titularPessoaId: string | null;
  titularOrganizacaoId: string | null;
  editalId: string | null;
  modalidadeId: string | null;
  acaoId: string | null;
  inicio: Date;
  fim: Date;
  encerradaEm: Date | null;
  renovadaDeId: string | null;
  indicacoes?: IndicacaoModelo[];
  titularPessoa?: { nomeCompleto: string; nomeSocial: string | null } | null;
  titularOrganizacao?: { razaoSocial: string } | null;
  edital?: { numero: string; ano: number; modalidades?: { id: string; nome: string }[] } | null;
  modalidade?: { nome: string } | null;
  acao?: { nome: string } | null;
}

/** Nome do titular e rótulo do vínculo (edital e modalidade, ou ação) para as telas. */
function rotulos(
  a: Pick<
    AutorizacaoModelo,
    'titularPessoa' | 'titularOrganizacao' | 'edital' | 'modalidade' | 'acao'
  >,
) {
  return {
    titularTipo: a.titularOrganizacao ? ('ORGANIZACAO' as const) : ('PESSOA' as const),
    titularNome:
      a.titularOrganizacao?.razaoSocial ??
      a.titularPessoa?.nomeSocial ??
      a.titularPessoa?.nomeCompleto ??
      '',
    vinculoTipo: a.acao ? ('ACAO' as const) : ('EDITAL' as const),
    vinculoRotulo: a.acao
      ? a.acao.nome
      : `Edital ${a.edital?.numero}/${a.edital?.ano} — ${a.modalidade?.nome ?? ''}`,
  };
}

function indicacao(i: IndicacaoModelo) {
  return {
    id: i.id,
    autorizacaoId: i.autorizacaoId,
    pessoaId: i.pessoaId,
    pessoaNome: i.pessoa.nomeSocial ?? i.pessoa.nomeCompleto,
    situacaoBase: i.situacaoBase,
    motivoRecusa: i.motivoRecusa,
    retiradaEm: i.retiradaEm ? deData(i.retiradaEm) : null,
    ocupaVaga: i.ocupaVaga,
    indicadaEm: i.indicadaEm.toISOString(),
    decididaEm: i.decididaEm ? i.decididaEm.toISOString() : null,
    // Só nas telas que carregam os aceites (detalhe da autorização); fora disso a chave não existe.
    ...(i.aceites ? { aceite: i.aceites[0] ?? null } : {}),
  };
}

/** Linha da lista: quem é o titular, a que se refere e quantas indicações aguardam decisão. */
function resumo(a: {
  id: string;
  inicio: Date;
  fim: Date;
  encerradaEm: Date | null;
  titularPessoa: { nomeCompleto: string; nomeSocial: string | null } | null;
  titularOrganizacao: { razaoSocial: string } | null;
  edital: { numero: string; ano: number } | null;
  modalidade: { nome: string } | null;
  acao: { nome: string } | null;
  indicacoes: { situacaoBase: string }[];
}) {
  return {
    id: a.id,
    titularTipo: rotulos(a).titularTipo,
    titularNome: rotulos(a).titularNome,
    vinculo: { tipo: rotulos(a).vinculoTipo, rotulo: rotulos(a).vinculoRotulo },
    inicio: deData(a.inicio),
    fim: deData(a.fim),
    encerradaEm: a.encerradaEm ? deData(a.encerradaEm) : null,
    indicacoesPendentes: a.indicacoes.filter((i) => i.situacaoBase === 'AGUARDANDO_APROVACAO')
      .length,
    indicacoesTotal: a.indicacoes.length,
  };
}

export const AutorizacoesView = {
  indicacao,
  resumo,

  autorizacao: (a: AutorizacaoModelo) => ({
    id: a.id,
    titular: { pessoaId: a.titularPessoaId, organizacaoId: a.titularOrganizacaoId },
    vinculo: { editalId: a.editalId, modalidadeId: a.modalidadeId, acaoId: a.acaoId },
    inicio: deData(a.inicio),
    fim: deData(a.fim),
    encerradaEm: a.encerradaEm ? deData(a.encerradaEm) : null,
    renovadaDeId: a.renovadaDeId,
    ...rotulos(a),
    /** Modalidades do edital: base da revisão de modalidade na tela. */
    modalidadesDoEdital: a.edital?.modalidades ?? [],
    indicacoes: (a.indicacoes ?? []).map(indicacao),
  }),

  lista: (itens: Parameters<typeof resumo>[0][], total: number, pagina: number) => ({
    itens: itens.map(resumo),
    total,
    pagina,
  }),

  opcoes: (o: {
    editais: {
      id: string;
      numero: string;
      ano: number;
      vigenciaInicio: Date;
      vigenciaFim: Date;
      programa: { nome: string };
      modalidades: { id: string; nome: string; vagas: number }[];
    }[];
    acoes: {
      id: string;
      nome: string;
      periodoInicio: Date;
      periodoFim: Date;
      organizacao: { razaoSocial: string };
    }[];
  }) => ({
    editais: o.editais.map((e) => ({
      id: e.id,
      numero: e.numero,
      ano: e.ano,
      programa: e.programa.nome,
      vigenciaInicio: deData(e.vigenciaInicio),
      vigenciaFim: deData(e.vigenciaFim),
      modalidades: e.modalidades,
    })),
    acoes: o.acoes.map((a) => ({
      id: a.id,
      nome: a.nome,
      instituicao: a.organizacao.razaoSocial,
      periodoInicio: deData(a.periodoInicio),
      periodoFim: deData(a.periodoFim),
    })),
  }),
};
