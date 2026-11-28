import { mascararCpf } from '../../comum/cripto/cripto.js';
import { deData } from '../../comum/validacao.js';

/** Camada de apresentação (View) de pessoas: o que sai nas listas, no resumo e na ficha completa. */

interface PessoaModelo {
  id: string;
  nomeCompleto: string;
  nomeSocial: string | null;
  cpfMeio: string;
  eMenorAte: Date;
  email: string;
  perfil: string;
  projetoNome: string | null;
  projetoDescricao: string | null;
  fotoId: string | null;
  situacaoCadastro: string;
  termo: { responsavelNome: string; parentesco: string; registradoEm: Date } | null;
  vinculos: {
    id: string;
    organizacaoId: string;
    papel: string;
    inicio: Date;
    fim: Date | null;
    organizacao: { id: string; razaoSocial: string };
  }[];
}

/** Dados que só a ficha completa mostra, já decifrados pelo service. */
export interface DadosSigilosos {
  cpf: string;
  nascimento: string;
  telefone: string;
}

/** Calculada na US3 a partir das autorizações; até lá, toda pessoa está "Sem autorização". */
const SEM_AUTORIZACAO = { codigo: 'SEM_AUTORIZACAO', rotulo: 'Sem autorização' } as const;

/** Forma comum de lista e resumo: CPF só mascarado, sem telefone nem nascimento. */
function resumo(p: PessoaModelo, hoje: string) {
  const menor = deData(p.eMenorAte) > hoje;
  return {
    id: p.id,
    nome: p.nomeSocial ?? p.nomeCompleto,
    nomeCompleto: p.nomeCompleto,
    nomeSocial: p.nomeSocial,
    cpfMascarado: mascararCpf(p.cpfMeio),
    email: p.email,
    perfil: p.perfil,
    projetoNome: p.projetoNome,
    projetoDescricao: p.projetoDescricao,
    temFoto: p.fotoId !== null,
    menor,
    situacaoCadastro: p.situacaoCadastro,
    podeSerIndicada: p.situacaoCadastro === 'COMPLETO',
    situacaoAcesso: SEM_AUTORIZACAO,
    termoResponsavel: p.termo
      ? {
          responsavelNome: p.termo.responsavelNome,
          parentesco: p.termo.parentesco,
          registradoEm: p.termo.registradoEm.toISOString(),
        }
      : null,
    vinculos: p.vinculos.map((v) => ({
      id: v.id,
      organizacaoId: v.organizacaoId,
      razaoSocial: v.organizacao.razaoSocial,
      papel: v.papel,
      inicio: deData(v.inicio),
      fim: v.fim ? deData(v.fim) : null,
    })),
  };
}

export const PessoasView = {
  resumo,

  /** Ficha completa: o resumo mais CPF, nascimento e telefone (abertura auditada). */
  completa: (p: PessoaModelo, sigilosos: DadosSigilosos, hoje: string) => ({
    ...resumo(p, hoje),
    ...sigilosos,
  }),

  lista: (itens: PessoaModelo[], total: number, pagina: number, hoje: string) => ({
    itens: itens.map((p) => resumo(p, hoje)),
    total,
    pagina,
  }),
};
