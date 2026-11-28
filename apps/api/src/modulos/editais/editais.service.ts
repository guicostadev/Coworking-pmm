import { createHash } from 'node:crypto';
import type {
  AcaoEntrada,
  DocumentoNormativoEntrada,
  EditalEntrada,
  ModalidadeEntrada,
  ProgramaEntrada,
} from '@coworking/contratos';
import { Injectable } from '@nestjs/common';
import { hojeIso } from '../../comum/config/ambiente.js';
import { AuditoriaService, type Tx } from '../../comum/auditoria/auditoria.service.js';
import { ErroNegocio } from '../../comum/erros/erro-negocio.js';
import { novoId } from '../../comum/ids.js';
import { PrismaService } from '../../comum/prisma/prisma.service.js';
import { deData, paraData } from '../../comum/validacao.js';
import { CoworkingService } from '../coworking/coworking.service.js';
import { cargaCabeNosTurnos } from '../coworking/regras-funcionamento.js';

const ehUnico = (e: unknown) => (e as { code?: string })?.code === 'P2002';
const naoEncontrado = (o: string) => new ErroNegocio(404, 'NAO_ENCONTRADO', `${o} não encontrado.`);

type EditalDb = Awaited<ReturnType<PrismaService['edital']['findUniqueOrThrow']>>;
type ModalidadeDb = Awaited<ReturnType<PrismaService['modalidade']['findUniqueOrThrow']>> & {
  turnos: { nomeTurno: string }[];
};

@Injectable()
export class EditaisService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditoria: AuditoriaService,
    private readonly coworking: CoworkingService,
  ) {}

  // ───────── Programas ─────────
  private programa(p: { id: string; nome: string; descricao: string | null; ativo: boolean }) {
    return { id: p.id, nome: p.nome, descricao: p.descricao, ativo: p.ativo };
  }

  async listarProgramas() {
    const itens = await this.prisma.programa.findMany({ orderBy: { nome: 'asc' } });
    return { itens: itens.map((p) => this.programa(p)), total: itens.length, pagina: 1 };
  }

  async criarPrograma(e: ProgramaEntrada, servidorId: string) {
    try {
      return await this.auditoria.emTransacao(async (tx, auditar) => {
        const p = await tx.programa.create({
          data: {
            id: novoId(),
            nome: e.nome,
            descricao: e.descricao ?? null,
            ativo: e.ativo,
            criadoPor: servidorId,
            atualizadoPor: servidorId,
          },
        });
        await auditar({
          servidorId,
          acao: 'programa.criar',
          entidade: 'programa',
          entidadeId: p.id,
          depois: e,
        });
        return this.programa(p);
      });
    } catch (err) {
      if (ehUnico(err))
        throw new ErroNegocio(409, 'NOME_DUPLICADO', 'Já existe um programa com esse nome.');
      throw err;
    }
  }

  async alterarPrograma(id: string, e: ProgramaEntrada, servidorId: string) {
    try {
      return await this.auditoria.emTransacao(async (tx, auditar) => {
        const antes = await tx.programa.findUnique({ where: { id } });
        if (!antes) throw naoEncontrado('Programa');
        const p = await tx.programa.update({
          where: { id },
          data: {
            nome: e.nome,
            descricao: e.descricao ?? null,
            ativo: e.ativo,
            atualizadoPor: servidorId,
          },
        });
        await auditar({
          servidorId,
          acao: 'programa.alterar',
          entidade: 'programa',
          entidadeId: id,
          antes: this.programa(antes),
          depois: this.programa(p),
        });
        return this.programa(p);
      });
    } catch (err) {
      if (ehUnico(err))
        throw new ErroNegocio(409, 'NOME_DUPLICADO', 'Já existe um programa com esse nome.');
      throw err;
    }
  }

  // ───────── Editais ─────────
  private edital(e: EditalDb) {
    return {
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
    };
  }

  private modalidade(m: ModalidadeDb) {
    return {
      id: m.id,
      nome: m.nome,
      frequenciaMinDias: m.frequenciaMinDiasSemana,
      cargaHorariaSemanalMin: m.cargaHorariaSemanalMin,
      turnos: m.turnos.map((t) => t.nomeTurno).sort(),
      vagas: m.vagas,
    };
  }

  private dadosEdital(e: EditalEntrada) {
    if (e.vigenciaFim < e.vigenciaInicio) {
      throw new ErroNegocio(
        422,
        'VIGENCIA_INVALIDA',
        'O fim da vigência deve ser depois do início.',
      );
    }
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

  async listarEditais() {
    const itens = await this.prisma.edital.findMany({
      orderBy: [{ ano: 'desc' }, { numero: 'desc' }],
    });
    return { itens: itens.map((e) => this.edital(e)), total: itens.length, pagina: 1 };
  }

  async obterEdital(id: string) {
    const e = await this.prisma.edital.findUnique({
      where: { id },
      include: { modalidades: { include: { turnos: true }, orderBy: { nome: 'asc' } } },
    });
    if (!e) throw naoEncontrado('Edital');
    return { ...this.edital(e), modalidades: e.modalidades.map((m) => this.modalidade(m)) };
  }

  async criarEdital(e: EditalEntrada, servidorId: string) {
    const dados = this.dadosEdital(e);
    try {
      return await this.auditoria.emTransacao(async (tx, auditar) => {
        if (!(await tx.programa.findUnique({ where: { id: e.programaId } })))
          throw naoEncontrado('Programa');
        const criado = await tx.edital.create({
          data: { id: novoId(), ...dados, criadoPor: servidorId, atualizadoPor: servidorId },
        });
        await auditar({
          servidorId,
          acao: 'edital.criar',
          entidade: 'edital',
          entidadeId: criado.id,
          depois: this.edital(criado),
        });
        return this.edital(criado);
      });
    } catch (err) {
      if (ehUnico(err))
        throw new ErroNegocio(
          409,
          'EDITAL_DUPLICADO',
          'Já existe um edital com esse número e ano neste programa.',
        );
      throw err;
    }
  }

  async alterarEdital(id: string, e: EditalEntrada, servidorId: string) {
    const dados = this.dadosEdital(e);
    try {
      return await this.auditoria.emTransacao(async (tx, auditar) => {
        const antes = await tx.edital.findUnique({ where: { id } });
        if (!antes) throw naoEncontrado('Edital');
        const soma = await tx.modalidade.aggregate({
          where: { editalId: id },
          _sum: { vagas: true },
        });
        if ((soma._sum.vagas ?? 0) > e.vagasTotal) {
          throw new ErroNegocio(
            422,
            'VAGAS_EXCEDEM_EDITAL',
            'As vagas das modalidades passam do total do edital.',
          );
        }
        const depois = await tx.edital.update({
          where: { id },
          data: { ...dados, atualizadoPor: servidorId },
        });
        await auditar({
          servidorId,
          acao: 'edital.alterar',
          entidade: 'edital',
          entidadeId: id,
          antes: this.edital(antes),
          depois: this.edital(depois),
        });
        return this.edital(depois);
      });
    } catch (err) {
      if (ehUnico(err))
        throw new ErroNegocio(
          409,
          'EDITAL_DUPLICADO',
          'Já existe um edital com esse número e ano neste programa.',
        );
      throw err;
    }
  }

  // ───────── Modalidades ─────────
  private async conferirModalidade(
    tx: Tx,
    editalId: string,
    m: ModalidadeEntrada,
    ignorarId?: string,
  ) {
    const edital = await tx.edital.findUnique({ where: { id: editalId } });
    if (!edital) throw naoEncontrado('Edital');
    const conf = await this.coworking.vigente(hojeIso());
    const turnos = (conf?.turnos ?? []).map((t) => ({
      diaSemana: t.diaSemana,
      nome: t.nome,
      inicio: t.inicio,
      fim: t.fim,
      exigeReserva: t.exigeReserva,
    }));
    const nomes = [...new Set(m.turnos)];
    if (
      !cargaCabeNosTurnos(m.cargaHorariaSemanalMin, nomes, turnos) ||
      nomes.some((n) => !turnos.some((t) => t.nome === n))
    ) {
      throw new ErroNegocio(
        422,
        'CARGA_INCOMPATIVEL_COM_FUNCIONAMENTO',
        'A carga horária não cabe nos turnos do funcionamento.',
      );
    }
    const outras = await tx.modalidade.aggregate({
      where: { editalId, ...(ignorarId ? { id: { not: ignorarId } } : {}) },
      _sum: { vagas: true },
    });
    if ((outras._sum.vagas ?? 0) + m.vagas > edital.vagasTotal) {
      throw new ErroNegocio(
        422,
        'VAGAS_EXCEDEM_EDITAL',
        'As vagas das modalidades passam do total do edital.',
      );
    }
    return nomes;
  }

  async criarModalidade(editalId: string, m: ModalidadeEntrada, servidorId: string) {
    try {
      return await this.auditoria.emTransacao(async (tx, auditar) => {
        const nomes = await this.conferirModalidade(tx, editalId, m);
        const criada = await tx.modalidade.create({
          data: {
            id: novoId(),
            editalId,
            nome: m.nome,
            frequenciaMinDiasSemana: m.frequenciaMinDias,
            cargaHorariaSemanalMin: m.cargaHorariaSemanalMin,
            vagas: m.vagas,
            criadoPor: servidorId,
            atualizadoPor: servidorId,
            turnos: { create: nomes.map((nomeTurno) => ({ nomeTurno })) },
          },
          include: { turnos: true },
        });
        await auditar({
          servidorId,
          acao: 'modalidade.criar',
          entidade: 'modalidade',
          entidadeId: criada.id,
          depois: this.modalidade(criada),
        });
        return this.modalidade(criada);
      });
    } catch (err) {
      if (ehUnico(err))
        throw new ErroNegocio(
          409,
          'NOME_DUPLICADO',
          'Já existe uma modalidade com esse nome neste edital.',
        );
      throw err;
    }
  }

  async alterarModalidade(editalId: string, id: string, m: ModalidadeEntrada, servidorId: string) {
    try {
      return await this.auditoria.emTransacao(async (tx, auditar) => {
        const antes = await tx.modalidade.findFirst({
          where: { id, editalId },
          include: { turnos: true },
        });
        if (!antes) throw naoEncontrado('Modalidade');
        const nomes = await this.conferirModalidade(tx, editalId, m, id);
        await tx.modalidadeTurno.deleteMany({ where: { modalidadeId: id } });
        const depois = await tx.modalidade.update({
          where: { id },
          data: {
            nome: m.nome,
            frequenciaMinDiasSemana: m.frequenciaMinDias,
            cargaHorariaSemanalMin: m.cargaHorariaSemanalMin,
            vagas: m.vagas,
            atualizadoPor: servidorId,
            turnos: { create: nomes.map((nomeTurno) => ({ nomeTurno })) },
          },
          include: { turnos: true },
        });
        await auditar({
          servidorId,
          acao: 'modalidade.alterar',
          entidade: 'modalidade',
          entidadeId: id,
          antes: this.modalidade(antes),
          depois: this.modalidade(depois),
        });
        return this.modalidade(depois);
      });
    } catch (err) {
      if (ehUnico(err))
        throw new ErroNegocio(
          409,
          'NOME_DUPLICADO',
          'Já existe uma modalidade com esse nome neste edital.',
        );
      throw err;
    }
  }

  // ───────── Ações ─────────
  private acao(a: {
    id: string;
    nome: string;
    organizacaoId: string;
    programaId: string | null;
    periodoInicio: Date;
    periodoFim: Date;
    vagas: number;
    horarios: { diaSemana: number; nomeTurno: string }[];
  }) {
    return {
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
    };
  }

  async listarAcoes() {
    const itens = await this.prisma.acao.findMany({
      include: { horarios: true },
      orderBy: { periodoInicio: 'desc' },
    });
    return { itens: itens.map((a) => this.acao(a)), total: itens.length, pagina: 1 };
  }

  private async conferirAcao(tx: Tx, a: AcaoEntrada) {
    if (a.periodoFim < a.periodoInicio) {
      throw new ErroNegocio(
        422,
        'VIGENCIA_INVALIDA',
        'O fim do período deve ser depois do início.',
      );
    }
    const org = await tx.organizacao.findUnique({ where: { id: a.organizacaoId } });
    if (!org) throw naoEncontrado('Organização');
    if (org.tipo !== 'INSTITUICAO') {
      throw new ErroNegocio(
        422,
        'ORGANIZACAO_NAO_E_INSTITUICAO',
        'A organização da ação deve ser uma instituição.',
      );
    }
    if (a.programaId && !(await tx.programa.findUnique({ where: { id: a.programaId } })))
      throw naoEncontrado('Programa');
    const conf = await this.coworking.vigente(hojeIso());
    const existentes = new Set((conf?.turnos ?? []).map((t) => `${t.diaSemana}|${t.nome}`));
    if (a.horarios.some((h) => !existentes.has(`${h.diaSemana}|${h.turno}`))) {
      throw new ErroNegocio(
        422,
        'HORARIO_FORA_DO_FUNCIONAMENTO',
        'Há horário fora do funcionamento do coworking.',
      );
    }
  }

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

  async criarAcao(a: AcaoEntrada, servidorId: string) {
    return this.auditoria.emTransacao(async (tx, auditar) => {
      await this.conferirAcao(tx, a);
      const { horarios, ...dados } = this.dadosAcao(a);
      const criada = await tx.acao.create({
        data: {
          id: novoId(),
          ...dados,
          criadoPor: servidorId,
          atualizadoPor: servidorId,
          horarios: { create: horarios },
        },
        include: { horarios: true },
      });
      await auditar({
        servidorId,
        acao: 'acao.criar',
        entidade: 'acao',
        entidadeId: criada.id,
        depois: this.acao(criada),
      });
      return this.acao(criada);
    });
  }

  async alterarAcao(id: string, a: AcaoEntrada, servidorId: string) {
    return this.auditoria.emTransacao(async (tx, auditar) => {
      const antes = await tx.acao.findUnique({ where: { id }, include: { horarios: true } });
      if (!antes) throw naoEncontrado('Ação');
      await this.conferirAcao(tx, a);
      const { horarios, ...dados } = this.dadosAcao(a);
      await tx.acaoHorario.deleteMany({ where: { acaoId: id } });
      const depois = await tx.acao.update({
        where: { id },
        data: { ...dados, atualizadoPor: servidorId, horarios: { create: horarios } },
        include: { horarios: true },
      });
      await auditar({
        servidorId,
        acao: 'acao.alterar',
        entidade: 'acao',
        entidadeId: id,
        antes: this.acao(antes),
        depois: this.acao(depois),
      });
      return this.acao(depois);
    });
  }

  // ───────── Documentos normativos ─────────
  private documento(d: {
    id: string;
    tipo: string;
    identificacao: string;
    versao: string;
    vigenteDesde: Date;
    link: string | null;
    textoHash: string;
  }) {
    return {
      id: d.id,
      tipo: d.tipo,
      identificacao: d.identificacao,
      versao: d.versao,
      vigenteDesde: deData(d.vigenteDesde),
      link: d.link,
      textoHash: d.textoHash,
    };
  }

  async vigentes(data = hojeIso()) {
    const resultado: Record<
      'REGIMENTO' | 'TERMO_AUTORIZACAO',
      ReturnType<EditaisService['documento']> | null
    > = { REGIMENTO: null, TERMO_AUTORIZACAO: null };
    for (const tipo of ['REGIMENTO', 'TERMO_AUTORIZACAO'] as const) {
      const d = await this.prisma.documentoNormativo.findFirst({
        where: { tipo, vigenteDesde: { lte: paraData(data) } },
        orderBy: { vigenteDesde: 'desc' },
      });
      resultado[tipo] = d ? this.documento(d) : null;
    }
    return resultado;
  }

  async criarDocumento(e: DocumentoNormativoEntrada, servidorId: string) {
    const textoHash = createHash('sha256').update(e.texto).digest('hex');
    try {
      return await this.auditoria.emTransacao(async (tx, auditar) => {
        const d = await tx.documentoNormativo.create({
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
        await auditar({
          servidorId,
          acao: 'documento_normativo.criar',
          entidade: 'documento_normativo',
          entidadeId: d.id,
          depois: this.documento(d),
        });
        return this.documento(d);
      });
    } catch (err) {
      if (ehUnico(err))
        throw new ErroNegocio(
          409,
          'VERSAO_DUPLICADA',
          'Já existe essa versão para o tipo de documento.',
        );
      throw err;
    }
  }
}
