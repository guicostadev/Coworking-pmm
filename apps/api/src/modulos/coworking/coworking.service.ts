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
import { ehViolacaoDeUnicidade } from '../../comum/prisma/erros.js';
import { deData } from '../../comum/validacao.js';
import { CoworkingRepository } from './coworking.repository.js';
import { CoworkingView } from './coworking.view.js';
import { validarTurnos } from './regras-funcionamento.js';

const MENSAGENS = {
  TURNOS_SOBREPOSTOS: 'Há turnos sobrepostos no mesmo dia.',
  FIM_ANTES_INICIO: 'O fim do turno deve ser depois do início.',
} as const;

@Injectable()
export class CoworkingService {
  constructor(
    private readonly repositorio: CoworkingRepository,
    private readonly auditoria: AuditoriaService,
  ) {}

  /** Configuração vigente na data (a de `vigenteDesde` mais recente que não passa da data). */
  async vigente(data: string) {
    return this.repositorio.configuracaoVigente(data);
  }

  async funcionamento(data = hojeIso()) {
    const [conf, excecoes, feriado] = await Promise.all([
      this.repositorio.configuracaoVigente(data),
      this.repositorio.excecoesDoDia(data),
      this.repositorio.feriadoDoDia(data),
    ]);
    return CoworkingView.funcionamento(data, conf, excecoes, feriado);
  }

  async definirFuncionamento(entrada: NovaConfiguracao, servidorId: string) {
    const erro = validarTurnos(entrada.turnos);
    if (erro) throw new ErroNegocio(422, erro, MENSAGENS[erro]);
    try {
      return await this.auditoria.emTransacao(async (tx, auditar) => {
        const id = await this.repositorio.criarConfiguracao(
          {
            vigenteDesde: entrada.vigenteDesde,
            observacao: entrada.observacao ?? null,
            turnos: entrada.turnos,
          },
          servidorId,
          tx,
        );
        await auditar({
          servidorId,
          acao: 'funcionamento.definir',
          entidade: 'configuracao_funcionamento',
          entidadeId: id,
          depois: entrada,
        });
        return CoworkingView.configuracaoCriada(id, entrada.vigenteDesde);
      });
    } catch (e) {
      if (ehViolacaoDeUnicidade(e)) {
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
      const especial = entrada.tipo === 'HORARIO_ESPECIAL';
      const id = await this.repositorio.criarExcecao(
        {
          data: entrada.data,
          espacoId: entrada.espacoId ?? null,
          tipo: entrada.tipo,
          inicio: especial ? (entrada.inicio ?? null) : null,
          fim: especial ? (entrada.fim ?? null) : null,
          motivo: entrada.motivo.trim(),
        },
        servidorId,
        tx,
      );
      await auditar({
        servidorId,
        acao: 'excecao_data.criar',
        entidade: 'excecao_data',
        entidadeId: id,
        depois: entrada,
      });
      return CoworkingView.excecaoCriada(id);
    });
  }

  // ── Espaços ──
  async listarEspacos() {
    return CoworkingView.espacos(await this.repositorio.listarEspacos());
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
        const e = await this.repositorio.criarEspaco(entrada, servidorId, tx);
        await auditar({
          servidorId,
          acao: 'espaco.criar',
          entidade: 'espaco_trabalho',
          entidadeId: e.id,
          depois: entrada,
        });
        return CoworkingView.espaco(e);
      });
    } catch (e) {
      if (ehViolacaoDeUnicidade(e))
        throw new ErroNegocio(409, 'NOME_DUPLICADO', 'Já existe um espaço com esse nome.');
      throw e;
    }
  }

  async alterarEspaco(id: string, entrada: EspacoEntrada, servidorId: string) {
    this.conferirCapacidade(entrada.capacidade);
    try {
      return await this.auditoria.emTransacao(async (tx, auditar) => {
        const antes = await this.repositorio.espacoPorId(id, tx);
        if (!antes) throw new ErroNegocio(404, 'NAO_ENCONTRADO', 'Espaço não encontrado.');
        const e = await this.repositorio.atualizarEspaco(id, entrada, servidorId, tx);
        await auditar({
          servidorId,
          acao: 'espaco.alterar',
          entidade: 'espaco_trabalho',
          entidadeId: id,
          antes: CoworkingView.espaco(antes),
          depois: CoworkingView.espaco(e),
        });
        return CoworkingView.espaco(e);
      });
    } catch (e) {
      if (ehViolacaoDeUnicidade(e))
        throw new ErroNegocio(409, 'NOME_DUPLICADO', 'Já existe um espaço com esse nome.');
      throw e;
    }
  }

  // ── Feriados ──
  async listarFeriados() {
    return CoworkingView.feriados(await this.repositorio.listarFeriados());
  }

  /** Datas de feriado e ponto facultativo (AAAA-MM-DD), para contar prazos em dias úteis. */
  async datasDeFeriado(): Promise<Set<string>> {
    return new Set((await this.repositorio.listarFeriados()).map((f) => deData(f.data)));
  }

  async criarFeriado(entrada: FeriadoEntrada, servidorId: string) {
    try {
      return await this.auditoria.emTransacao(async (tx, auditar) => {
        const f = await this.repositorio.criarFeriado(entrada, servidorId, tx);
        await auditar({
          servidorId,
          acao: 'feriado.criar',
          entidade: 'feriado',
          entidadeId: f.id,
          depois: entrada,
        });
        return CoworkingView.feriado(f);
      });
    } catch (e) {
      if (ehViolacaoDeUnicidade(e))
        throw new ErroNegocio(409, 'DATA_DUPLICADA', 'Já existe um feriado nessa data.');
      throw e;
    }
  }

  async removerFeriado(id: string, servidorId: string) {
    await this.auditoria.emTransacao(async (tx, auditar) => {
      const antes = await this.repositorio.feriadoPorId(id, tx);
      if (!antes) throw new ErroNegocio(404, 'NAO_ENCONTRADO', 'Feriado não encontrado.');
      await this.repositorio.removerFeriado(id, tx);
      await auditar({
        servidorId,
        acao: 'feriado.remover',
        entidade: 'feriado',
        entidadeId: id,
        antes: { data: CoworkingView.feriado(antes).data, descricao: antes.descricao },
      });
    });
  }
}
