import type {
  AcaoEntrada,
  DocumentoNormativoEntrada,
  EditalEntrada,
  ProgramaEntrada,
} from '@coworking/contratos';
import { Injectable } from '@nestjs/common';
import type { Tx } from '../../comum/auditoria/auditoria.service.js';
import { novoId } from '../../comum/ids.js';
import { PrismaService } from '../../comum/prisma/prisma.service.js';
import { paraData } from '../../comum/validacao.js';

/** Dados de modalidade já normalizados pelo service (turnos sem repetição). */
export interface ModalidadeGravar {
  nome: string;
  frequenciaMinDias: number;
  cargaHorariaSemanalMin: number;
  vagas: number;
  turnos: string[];
}

export type TipoDocumento = DocumentoNormativoEntrada['tipo'];

/** Único ponto de acesso ao banco de programas, editais, modalidades, ações e documentos. */
@Injectable()
export class EditaisRepository {
  constructor(private readonly prisma: PrismaService) {}

  private cliente(tx?: Tx) {
    return tx ?? this.prisma;
  }

  // ── Programas ──
  listarProgramas() {
    return this.prisma.programa.findMany({ orderBy: { nome: 'asc' } });
  }

  programaPorId(id: string, tx?: Tx) {
    return this.cliente(tx).programa.findUnique({ where: { id } });
  }

  criarPrograma(e: ProgramaEntrada, servidorId: string, tx: Tx) {
    return tx.programa.create({
      data: {
        id: novoId(),
        nome: e.nome,
        descricao: e.descricao ?? null,
        ativo: e.ativo,
        criadoPor: servidorId,
        atualizadoPor: servidorId,
      },
    });
  }

  atualizarPrograma(id: string, e: ProgramaEntrada, servidorId: string, tx: Tx) {
    return tx.programa.update({
      where: { id },
      data: {
        nome: e.nome,
        descricao: e.descricao ?? null,
        ativo: e.ativo,
        atualizadoPor: servidorId,
      },
    });
  }

  // ── Editais ──
  private dadosEdital(e: EditalEntrada) {
    return {
      programaId: e.programaId,
      numero: e.numero,
      ano: e.ano,
      linkPublicacao: e.link ?? null,
      vigenciaInicio: paraData(e.vigenciaInicio),
      vigenciaFim: paraData(e.vigenciaFim),
      vagasTotal: e.vagasTotal,
      vigenciaPadraoMeses: e.vigenciaPadraoMeses,
      permiteRenovacao: e.permiteRenovacao,
      exigePjRenovacaoPf: e.exigePjRenovacaoPf,
      idadeMinima: e.idadeMinima,
      aceitaMenores: e.aceitaMenores,
    };
  }

  listarEditais() {
    return this.prisma.edital.findMany({ orderBy: [{ ano: 'desc' }, { numero: 'desc' }] });
  }

  editalComModalidades(id: string) {
    return this.prisma.edital.findUnique({
      where: { id },
      include: { modalidades: { include: { turnos: true }, orderBy: { nome: 'asc' } } },
    });
  }

  editalPorId(id: string, tx?: Tx) {
    return this.cliente(tx).edital.findUnique({ where: { id } });
  }

  criarEdital(e: EditalEntrada, servidorId: string, tx: Tx) {
    return tx.edital.create({
      data: {
        id: novoId(),
        ...this.dadosEdital(e),
        criadoPor: servidorId,
        atualizadoPor: servidorId,
      },
    });
  }

  atualizarEdital(id: string, e: EditalEntrada, servidorId: string, tx: Tx) {
    return tx.edital.update({
      where: { id },
      data: { ...this.dadosEdital(e), atualizadoPor: servidorId },
    });
  }

  // ── Modalidades ──
  /** Soma das vagas das modalidades do edital, podendo ignorar uma (a que está sendo alterada). */
  async somaVagasModalidades(editalId: string, ignorarId: string | undefined, tx: Tx) {
    const soma = await tx.modalidade.aggregate({
      where: { editalId, ...(ignorarId ? { id: { not: ignorarId } } : {}) },
      _sum: { vagas: true },
    });
    return soma._sum.vagas ?? 0;
  }

  modalidadeDoEdital(id: string, editalId: string, tx: Tx) {
    return tx.modalidade.findFirst({ where: { id, editalId }, include: { turnos: true } });
  }

  criarModalidade(editalId: string, m: ModalidadeGravar, servidorId: string, tx: Tx) {
    return tx.modalidade.create({
      data: {
        id: novoId(),
        editalId,
        nome: m.nome,
        frequenciaMinDiasSemana: m.frequenciaMinDias,
        cargaHorariaSemanalMin: m.cargaHorariaSemanalMin,
        vagas: m.vagas,
        criadoPor: servidorId,
        atualizadoPor: servidorId,
        turnos: { create: m.turnos.map((nomeTurno) => ({ nomeTurno })) },
      },
      include: { turnos: true },
    });
  }

  async atualizarModalidade(id: string, m: ModalidadeGravar, servidorId: string, tx: Tx) {
    await tx.modalidadeTurno.deleteMany({ where: { modalidadeId: id } });
    return tx.modalidade.update({
      where: { id },
      data: {
        nome: m.nome,
        frequenciaMinDiasSemana: m.frequenciaMinDias,
        cargaHorariaSemanalMin: m.cargaHorariaSemanalMin,
        vagas: m.vagas,
        atualizadoPor: servidorId,
        turnos: { create: m.turnos.map((nomeTurno) => ({ nomeTurno })) },
      },
      include: { turnos: true },
    });
  }

  // ── Ações ──
  private dadosAcao(a: AcaoEntrada) {
    const horarios = [...new Map(a.horarios.map((h) => [`${h.diaSemana}|${h.turno}`, h])).values()];
    return {
      nome: a.nome,
      organizacaoId: a.organizacaoId,
      programaId: a.programaId ?? null,
      periodoInicio: paraData(a.periodoInicio),
      periodoFim: paraData(a.periodoFim),
      vagas: a.vagas,
      horarios: horarios.map((h) => ({ diaSemana: h.diaSemana, nomeTurno: h.turno })),
    };
  }

  listarAcoes() {
    return this.prisma.acao.findMany({
      include: { horarios: true },
      orderBy: { periodoInicio: 'desc' },
    });
  }

  acaoPorId(id: string, tx?: Tx) {
    return (tx ?? this.prisma).acao.findUnique({ where: { id }, include: { horarios: true } });
  }

  organizacaoPorId(id: string, tx: Tx) {
    return tx.organizacao.findUnique({ where: { id } });
  }

  criarAcao(a: AcaoEntrada, servidorId: string, tx: Tx) {
    const { horarios, ...dados } = this.dadosAcao(a);
    return tx.acao.create({
      data: {
        id: novoId(),
        ...dados,
        criadoPor: servidorId,
        atualizadoPor: servidorId,
        horarios: { create: horarios },
      },
      include: { horarios: true },
    });
  }

  async atualizarAcao(id: string, a: AcaoEntrada, servidorId: string, tx: Tx) {
    const { horarios, ...dados } = this.dadosAcao(a);
    await tx.acaoHorario.deleteMany({ where: { acaoId: id } });
    return tx.acao.update({
      where: { id },
      data: { ...dados, atualizadoPor: servidorId, horarios: { create: horarios } },
      include: { horarios: true },
    });
  }

  // ── Documentos normativos ──
  documentoVigente(tipo: TipoDocumento, data: string) {
    return this.prisma.documentoNormativo.findFirst({
      where: { tipo, vigenteDesde: { lte: paraData(data) } },
      orderBy: { vigenteDesde: 'desc' },
    });
  }

  criarDocumento(e: DocumentoNormativoEntrada, textoHash: string, servidorId: string, tx: Tx) {
    return tx.documentoNormativo.create({
      data: {
        id: novoId(),
        tipo: e.tipo,
        identificacao: e.identificacao,
        versao: e.versao,
        vigenteDesde: paraData(e.vigenteDesde),
        link: e.link ?? null,
        textoHash,
        criadoPor: servidorId,
        atualizadoPor: servidorId,
      },
    });
  }
}
