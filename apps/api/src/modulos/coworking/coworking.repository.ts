import type { FeriadoEntrada } from '@coworking/contratos';
import { Injectable } from '@nestjs/common';
import type { Tx } from '../../comum/auditoria/auditoria.service.js';
import { novoId } from '../../comum/ids.js';
import { PrismaService } from '../../comum/prisma/prisma.service.js';
import { paraData } from '../../comum/validacao.js';

/** Dados de um turno como o service os entrega ao repository. */
export interface TurnoGravar {
  diaSemana: number;
  nome: string;
  inicio: string;
  fim: string;
  exigeReserva: boolean;
}

export interface EspacoGravar {
  nome: string;
  capacidade: number;
  ativo: boolean;
}

/** Único ponto de acesso ao banco do módulo de funcionamento, espaços e feriados. */
@Injectable()
export class CoworkingRepository {
  constructor(private readonly prisma: PrismaService) {}

  private cliente(tx?: Tx) {
    return tx ?? this.prisma;
  }

  /** Configuração de `vigenteDesde` mais recente que não passa da data. */
  configuracaoVigente(data: string, tx?: Tx) {
    return this.cliente(tx).configuracaoFuncionamento.findFirst({
      where: { vigenteDesde: { lte: paraData(data) } },
      orderBy: { vigenteDesde: 'desc' },
      include: { turnos: true },
    });
  }

  async criarConfiguracao(
    dados: { vigenteDesde: string; observacao: string | null; turnos: TurnoGravar[] },
    servidorId: string,
    tx: Tx,
  ): Promise<string> {
    const id = novoId();
    await tx.configuracaoFuncionamento.create({
      data: {
        id,
        vigenteDesde: paraData(dados.vigenteDesde),
        observacao: dados.observacao,
        criadoPor: servidorId,
        atualizadoPor: servidorId,
        turnos: { create: dados.turnos.map((t) => ({ id: novoId(), ...t })) },
      },
    });
    return id;
  }

  excecoesDoDia(data: string, tx?: Tx) {
    return this.cliente(tx).excecaoData.findMany({ where: { data: paraData(data) } });
  }

  async criarExcecao(
    dados: {
      data: string;
      espacoId: string | null;
      tipo: 'FECHADO' | 'HORARIO_ESPECIAL';
      inicio: string | null;
      fim: string | null;
      motivo: string;
    },
    servidorId: string,
    tx: Tx,
  ): Promise<string> {
    const id = novoId();
    await tx.excecaoData.create({
      data: {
        id,
        ...dados,
        data: paraData(dados.data),
        criadoPor: servidorId,
        atualizadoPor: servidorId,
      },
    });
    return id;
  }

  listarEspacos(tx?: Tx) {
    return this.cliente(tx).espacoTrabalho.findMany({ orderBy: { nome: 'asc' } });
  }

  espacoPorId(id: string, tx?: Tx) {
    return this.cliente(tx).espacoTrabalho.findUnique({ where: { id } });
  }

  criarEspaco(dados: EspacoGravar, servidorId: string, tx: Tx) {
    return tx.espacoTrabalho.create({
      data: { id: novoId(), ...dados, criadoPor: servidorId, atualizadoPor: servidorId },
    });
  }

  atualizarEspaco(id: string, dados: EspacoGravar, servidorId: string, tx: Tx) {
    return tx.espacoTrabalho.update({
      where: { id },
      data: { ...dados, atualizadoPor: servidorId },
    });
  }

  feriadoDoDia(data: string, tx?: Tx) {
    return this.cliente(tx).feriado.findUnique({ where: { data: paraData(data) } });
  }

  listarFeriados(tx?: Tx) {
    return this.cliente(tx).feriado.findMany({ orderBy: { data: 'asc' } });
  }

  feriadoPorId(id: string, tx?: Tx) {
    return this.cliente(tx).feriado.findUnique({ where: { id } });
  }

  criarFeriado(dados: FeriadoEntrada, servidorId: string, tx: Tx) {
    return tx.feriado.create({
      data: {
        id: novoId(),
        ...dados,
        data: paraData(dados.data),
        criadoPor: servidorId,
        atualizadoPor: servidorId,
      },
    });
  }

  async removerFeriado(id: string, tx: Tx): Promise<void> {
    await tx.feriado.delete({ where: { id } });
  }
}
