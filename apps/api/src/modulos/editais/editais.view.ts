import { deData } from '../../comum/validacao.js';

/** Camada de apresentação (View) do módulo de editais: define exatamente o que a API devolve. */

interface ProgramaModelo {
  id: string;
  nome: string;
  descricao: string | null;
  ativo: boolean;
}
interface EditalModelo {
  id: string;
  programaId: string;
  numero: string;
  ano: number;
  linkPublicacao: string | null;
  vigenciaInicio: Date;
  vigenciaFim: Date;
  vagasTotal: number;
  vigenciaPadraoMeses: number;
  permiteRenovacao: boolean;
  exigePjRenovacaoPf: boolean;
  idadeMinima: number | null;
  aceitaMenores: boolean;
}
interface ModalidadeModelo {
  id: string;
  nome: string;
  frequenciaMinDiasSemana: number;
  cargaHorariaSemanalMin: number;
  vagas: number;
  turnos: { nomeTurno: string }[];
}
interface AcaoModelo {
  id: string;
  nome: string;
  organizacaoId: string;
  programaId: string | null;
  periodoInicio: Date;
  periodoFim: Date;
  vagas: number;
  horarios: { diaSemana: number; nomeTurno: string }[];
}
interface DocumentoModelo {
  id: string;
  tipo: string;
  identificacao: string;
  versao: string;
  vigenteDesde: Date;
  link: string | null;
  textoHash: string;
}

const lista = <T, V>(itens: T[], f: (i: T) => V) => ({
  itens: itens.map(f),
  total: itens.length,
  pagina: 1,
});

export const EditaisView = {
  programa: (p: ProgramaModelo) => ({
    id: p.id,
    nome: p.nome,
    descricao: p.descricao,
    ativo: p.ativo,
  }),
  programas: (itens: ProgramaModelo[]) => lista(itens, EditaisView.programa),

  edital: (e: EditalModelo) => ({
    id: e.id,
    programaId: e.programaId,
    numero: e.numero,
    ano: e.ano,
    link: e.linkPublicacao,
    vigenciaInicio: deData(e.vigenciaInicio),
    vigenciaFim: deData(e.vigenciaFim),
    vagasTotal: e.vagasTotal,
    vigenciaPadraoMeses: e.vigenciaPadraoMeses,
    permiteRenovacao: e.permiteRenovacao,
    exigePjRenovacaoPf: e.exigePjRenovacaoPf,
    idadeMinima: e.idadeMinima,
    aceitaMenores: e.aceitaMenores,
  }),
  editais: (itens: EditalModelo[]) => lista(itens, EditaisView.edital),
  editalComModalidades: (e: EditalModelo & { modalidades: ModalidadeModelo[] }) => ({
    ...EditaisView.edital(e),
    modalidades: e.modalidades.map((m) => EditaisView.modalidade(m)),
  }),

  modalidade: (m: ModalidadeModelo) => ({
    id: m.id,
    nome: m.nome,
    frequenciaMinDias: m.frequenciaMinDiasSemana,
    cargaHorariaSemanalMin: m.cargaHorariaSemanalMin,
    turnos: m.turnos.map((t) => t.nomeTurno).sort(),
    vagas: m.vagas,
  }),

  acao: (a: AcaoModelo) => ({
    id: a.id,
    nome: a.nome,
    organizacaoId: a.organizacaoId,
    programaId: a.programaId,
    periodoInicio: deData(a.periodoInicio),
    periodoFim: deData(a.periodoFim),
    vagas: a.vagas,
    horarios: a.horarios
      .map((h) => ({ diaSemana: h.diaSemana, turno: h.nomeTurno }))
      .sort((x, y) => x.diaSemana - y.diaSemana || x.turno.localeCompare(y.turno)),
  }),
  acoes: (itens: AcaoModelo[]) => lista(itens, EditaisView.acao),

  documento: (d: DocumentoModelo) => ({
    id: d.id,
    tipo: d.tipo,
    identificacao: d.identificacao,
    versao: d.versao,
    vigenteDesde: deData(d.vigenteDesde),
    link: d.link,
    textoHash: d.textoHash,
  }),
};
