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
  };
}

export const AutorizacoesView = {
  indicacao,

  autorizacao: (a: AutorizacaoModelo) => ({
    id: a.id,
    titular: { pessoaId: a.titularPessoaId, organizacaoId: a.titularOrganizacaoId },
    vinculo: { editalId: a.editalId, modalidadeId: a.modalidadeId, acaoId: a.acaoId },
    inicio: deData(a.inicio),
    fim: deData(a.fim),
    encerradaEm: a.encerradaEm ? deData(a.encerradaEm) : null,
    renovadaDeId: a.renovadaDeId,
    indicacoes: (a.indicacoes ?? []).map(indicacao),
  }),
};
