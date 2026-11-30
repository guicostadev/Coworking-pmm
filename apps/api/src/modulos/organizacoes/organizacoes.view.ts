import { deData } from '../../comum/validacao.js';
import type { HistoricoDecisao } from '../autorizacoes/situacao-pessoa.js';

/** Camada de apresentação (View) de organizações. Organização não é usuária: sem situação de acesso. */

interface OrganizacaoModelo {
  id: string;
  tipo: string;
  cnpj: string;
  razaoSocial: string;
  nomeFantasia: string | null;
  email: string | null;
  telefone: string | null;
  projetoNome: string | null;
  projetoDescricao: string | null;
  vinculos: {
    id: string;
    pessoaId: string;
    papel: string;
    inicio: Date;
    fim: Date | null;
    pessoa: { id: string; nomeCompleto: string; nomeSocial: string | null };
  }[];
}

export const OrganizacoesView = {
  vinculo(v: OrganizacaoModelo['vinculos'][number]) {
    return {
      id: v.id,
      pessoaId: v.pessoaId,
      pessoaNome: v.pessoa.nomeSocial ?? v.pessoa.nomeCompleto,
      papel: v.papel,
      inicio: deData(v.inicio),
      fim: v.fim ? deData(v.fim) : null,
    };
  },

  /** Resumo: dados públicos da PJ e vínculos. Contato e descrição ficam para a ficha completa. */
  resumo(o: OrganizacaoModelo, hoje: string, historico?: HistoricoDecisao[]) {
    const vinculos = o.vinculos.map((v) => OrganizacoesView.vinculo(v));
    return {
      id: o.id,
      tipo: o.tipo,
      cnpj: o.cnpj,
      razaoSocial: o.razaoSocial,
      nomeFantasia: o.nomeFantasia,
      projetoNome: o.projetoNome,
      responsavel:
        vinculos.find((v) => v.papel === 'RESPONSAVEL' && (!v.fim || v.fim >= hoje)) ?? null,
      vinculos,
      ...(historico ? { alertaHistorico: historico.length > 0 ? historico : null } : {}),
    };
  },

  completa(o: OrganizacaoModelo, hoje: string, historico?: HistoricoDecisao[]) {
    return {
      ...OrganizacoesView.resumo(o, hoje, historico),
      email: o.email,
      telefone: o.telefone,
      projetoDescricao: o.projetoDescricao,
    };
  },

  lista(itens: OrganizacaoModelo[], total: number, pagina: number, hoje: string) {
    return { itens: itens.map((o) => OrganizacoesView.resumo(o, hoje)), total, pagina };
  },
};
