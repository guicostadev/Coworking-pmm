import {
  type ExcecaoDataEntrada,
  type EspacoEntrada,
  type FeriadoEntrada,
  type NovaConfiguracao,
  minutosDe,
} from '@coworking/contratos';
import { Injectable } from '@nestjs/common';
import { hojeIso } from '../../comum/config/ambiente.js';
import { AuditoriaService } from '../../comum/auditoria/auditoria.service.js';
import { ErroNegocio } from '../../comum/erros/erro-negocio.js';
import { novoId } from '../../comum/ids.js';
import { PrismaService } from '../../comum/prisma/prisma.service.js';
import { deData, paraData } from '../../comum/validacao.js';
import { validarTurnos } from './regras-funcionamento.js';

const MENSAGENS = {
  TURNOS_SOBREPOSTOS: 'Há turnos sobrepostos no mesmo dia.',
  FIM_ANTES_INICIO: 'O fim do turno deve ser depois do início.',
} as const;

const ehUnico = (e: unknown) => (e as { code?: string })?.code === 'P2002';

@Injectable()
export class CoworkingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditoria: AuditoriaService,
  ) {}

  /** Configuração vigente na data (a de `vigenteDesde` mais recente que não passa da data). */
  async vigente(data: string) {
    const conf = await this.prisma.configuracaoFuncionamento.findFirst({
      where: { vigenteDesde: { lte: paraData(data) } },
      orderBy: { vigenteDesde: 'desc' },
      include: { turnos: true },
    });
    return conf;
  }

  async funcionamento(data = hojeIso()) {
    const conf = await this.vigente(data);
    const excecoes = await this.prisma.excecaoData.findMany({ where: { data: paraData(data) } });
    const feriado = await this.prisma.feriado.findUnique({ where: { data: paraData(data) } });
    return {
      data,
      vigenteDesde: conf ? deData(conf.vigenteDesde) : null,
      turnos: (conf?.turnos ?? [])
        .map((t) => ({
          diaSemana: t.diaSemana,
          nome: t.nome,
          inicio: t.inicio,
          fim: t.fim,
          exigeReserva: t.exigeReserva,
        }))
        .sort((a, b) => a.diaSemana - b.diaSemana || a.inicio.localeCompare(b.inicio)),
      excecoes: excecoes.map((e) => ({
        id: e.id,
        espacoId: e.espacoId,
        tipo: e.tipo,
        inicio: e.inicio,
        fim: e.fim,
        motivo: e.motivo,
      })),
      feriado: feriado ? { descricao: feriado.descricao, abrangencia: feriado.abrangencia } : null,
    };
  }

  async definirFuncionamento(entrada: NovaConfiguracao, servidorId: string) {
    const erro = validarTurnos(entrada.turnos);
    if (erro) throw new ErroNegocio(422, erro, MENSAGENS[erro]);
    try {
      return await this.auditoria.emTransacao(async (tx, auditar) => {
        const id = novoId();
        await tx.configuracaoFuncionamento.create({
          data: {
            id,
            vigenteDesde: paraData(entrada.vigenteDesde),
            observacao: entrada.observacao ?? null,
            criadoPor: servidorId,
            atualizadoPor: servidorId,
            turnos: {
              create: entrada.turnos.map((t) => ({ id: novoId(), ...t })),
            },
          },
        });
        await auditar({
          servidorId,
          acao: 'funcionamento.definir',
          entidade: 'configuracao_funcionamento',
          entidadeId: id,
          depois: entrada,
        });
        return { id, vigenteDesde: entrada.vigenteDesde };
      });
    } catch (e) {
      if (ehUnico(e)) {
        throw new ErroNegocio(
          409,
          'DATA_DUPLICADA',
          'Já existe um horário com essa data de início.',
        );
      }
      throw e;
    }
  }

  async criarExcecao(entrada: ExcecaoDataEntrada, servidorId: string) {
    if (!entrada.motivo.trim()) {
      throw new ErroNegocio(422, 'MOTIVO_OBRIGATORIO', 'Informe o motivo.');
    }
    if (entrada.tipo === 'HORARIO_ESPECIAL') {
      if (!entrada.inicio || !entrada.fim || minutosDe(entrada.fim) <= minutosDe(entrada.inicio)) {
        throw new ErroNegocio(422, 'FIM_ANTES_INICIO', MENSAGENS.FIM_ANTES_INICIO);
      }
    }
    return this.auditoria.emTransacao(async (tx, auditar) => {
      const id = novoId();
      await tx.excecaoData.create({
        data: {
          id,
          data: paraData(entrada.data),
          espacoId: entrada.espacoId ?? null,
          tipo: entrada.tipo,
          inicio: entrada.tipo === 'HORARIO_ESPECIAL' ? (entrada.inicio ?? null) : null,
          fim: entrada.tipo === 'HORARIO_ESPECIAL' ? (entrada.fim ?? null) : null,
          motivo: entrada.motivo.trim(),
          criadoPor: servidorId,
          atualizadoPor: servidorId,
        },
      });
      await auditar({
        servidorId,
        acao: 'excecao_data.criar',
        entidade: 'excecao_data',
        entidadeId: id,
        depois: entrada,
      });
      return { id };
    });
  }

  // ── Espaços ──
  async listarEspacos() {
    const itens = await this.prisma.espacoTrabalho.findMany({ orderBy: { nome: 'asc' } });
    return { itens: itens.map((e) => this.espaco(e)), total: itens.length, pagina: 1 };
  }

  private espaco(e: { id: string; nome: string; capacidade: number; ativo: boolean }) {
    return { id: e.id, nome: e.nome, capacidade: e.capacidade, ativo: e.ativo };
  }

  private conferirCapacidade(c: number) {
    if (c < 1 || c > 500) {
      throw new ErroNegocio(
        422,
        'CAPACIDADE_INVALIDA',
        'A capacidade deve ser de 1 a 500 pessoas.',
      );
    }
  }

  async criarEspaco(entrada: EspacoEntrada, servidorId: string) {
    this.conferirCapacidade(entrada.capacidade);
    try {
      return await this.auditoria.emTransacao(async (tx, auditar) => {
        const e = await tx.espacoTrabalho.create({
          data: { id: novoId(), ...entrada, criadoPor: servidorId, atualizadoPor: servidorId },
        });
        await auditar({
          servidorId,
          acao: 'espaco.criar',
          entidade: 'espaco_trabalho',
          entidadeId: e.id,
          depois: entrada,
        });
        return this.espaco(e);
      });
    } catch (e) {
      if (ehUnico(e))
        throw new ErroNegocio(409, 'NOME_DUPLICADO', 'Já existe um espaço com esse nome.');
      throw e;
    }
  }

  async alterarEspaco(id: string, entrada: EspacoEntrada, servidorId: string) {
    this.conferirCapacidade(entrada.capacidade);
    try {
      return await this.auditoria.emTransacao(async (tx, auditar) => {
        const antes = await tx.espacoTrabalho.findUnique({ where: { id } });
        if (!antes) throw new ErroNegocio(404, 'NAO_ENCONTRADO', 'Espaço não encontrado.');
        const e = await tx.espacoTrabalho.update({
          where: { id },
          data: { ...entrada, atualizadoPor: servidorId },
        });
        await auditar({
          servidorId,
          acao: 'espaco.alterar',
          entidade: 'espaco_trabalho',
          entidadeId: id,
          antes: this.espaco(antes),
          depois: this.espaco(e),
        });
        return this.espaco(e);
      });
    } catch (e) {
      if (ehUnico(e))
        throw new ErroNegocio(409, 'NOME_DUPLICADO', 'Já existe um espaço com esse nome.');
      throw e;
    }
  }

  // ── Feriados ──
  async listarFeriados() {
    const itens = await this.prisma.feriado.findMany({ orderBy: { data: 'asc' } });
    return {
      itens: itens.map((f) => ({
        id: f.id,
        data: deData(f.data),
        descricao: f.descricao,
        abrangencia: f.abrangencia,
      })),
      total: itens.length,
      pagina: 1,
    };
  }

  async criarFeriado(entrada: FeriadoEntrada, servidorId: string) {
    try {
      return await this.auditoria.emTransacao(async (tx, auditar) => {
        const f = await tx.feriado.create({
          data: {
            id: novoId(),
            ...entrada,
            data: paraData(entrada.data),
            criadoPor: servidorId,
            atualizadoPor: servidorId,
          },
        });
        await auditar({
          servidorId,
          acao: 'feriado.criar',
          entidade: 'feriado',
          entidadeId: f.id,
          depois: entrada,
        });
        return { id: f.id, data: entrada.data, descricao: f.descricao, abrangencia: f.abrangencia };
      });
    } catch (e) {
      if (ehUnico(e))
        throw new ErroNegocio(409, 'DATA_DUPLICADA', 'Já existe um feriado nessa data.');
      throw e;
    }
  }

  async removerFeriado(id: string, servidorId: string) {
    await this.auditoria.emTransacao(async (tx, auditar) => {
      const antes = await tx.feriado.findUnique({ where: { id } });
      if (!antes) throw new ErroNegocio(404, 'NAO_ENCONTRADO', 'Feriado não encontrado.');
      await tx.feriado.delete({ where: { id } });
      await auditar({
        servidorId,
        acao: 'feriado.remover',
        entidade: 'feriado',
        entidadeId: id,
        antes: { data: deData(antes.data), descricao: antes.descricao },
      });
    });
  }
}
