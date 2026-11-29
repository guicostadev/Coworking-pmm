import {
  PRAZO_RECURSO_DIAS_UTEIS,
  SUSPENSAO_MAXIMA_DIAS,
  SUSPENSAO_MINIMA_DIAS,
  type DecisaoEntrada,
  type RecursoEntrada,
  type ResultadoRecursoEntrada,
} from '@coworking/contratos';
import { Injectable } from '@nestjs/common';
import { AuditoriaService } from '../../comum/auditoria/auditoria.service.js';
import { somarDiasUteis } from '../../comum/calendario/dias-uteis.js';
import { hojeIso } from '../../comum/config/ambiente.js';
import { ErroNegocio } from '../../comum/erros/erro-negocio.js';
import { deData } from '../../comum/validacao.js';
import { CoworkingService } from '../coworking/coworking.service.js';
import { DecisoesRepository } from './decisoes.repository.js';
import { DecisoesView } from './decisoes.view.js';

const naoEncontrada = (o: string) => new ErroNegocio(404, 'NAO_ENCONTRADO', `${o} não encontrada.`);
const vazio = (v: string | undefined) => v === undefined || v.trim() === '';

/**
 * Registro das decisões da autoridade (FR-028 a FR-032). O sistema só registra e aplica o efeito
 * da data informada; nunca decide nada por conta própria. Os efeitos em `ocupacao_vigente` e
 * `ocupa_vaga` acontecem na mesma transação do registro quando a data de efeito já chegou; senão
 * o worker (e a leitura por data) cuidam deles.
 */
@Injectable()
export class DecisoesService {
  constructor(
    private readonly repositorio: DecisoesRepository,
    private readonly auditoria: AuditoriaService,
    private readonly coworking: CoworkingService,
  ) {}

  async registrar(entrada: DecisaoEntrada, servidorId: string) {
    this.conferirCampos(entrada);
    const { tipo, alvo } = entrada;
    const dias = entrada.suspensaoDias;
    if (tipo === 'SUSPENSAO' && (dias! < SUSPENSAO_MINIMA_DIAS || dias! > SUSPENSAO_MAXIMA_DIAS)) {
      throw new ErroNegocio(
        422,
        'SUSPENSAO_FORA_DO_INTERVALO',
        `A suspensão deve ser de ${SUSPENSAO_MINIMA_DIAS} a ${SUSPENSAO_MAXIMA_DIAS} dias (art. 24, § 4º).`,
        {},
        { suspensaoDias: `Informe de ${SUSPENSAO_MINIMA_DIAS} a ${SUSPENSAO_MAXIMA_DIAS} dias.` },
      );
    }
    const sobreAutorizacao = tipo === 'REVOGACAO';
    if (
      sobreAutorizacao
        ? !alvo.autorizacaoId || alvo.indicacaoId
        : !alvo.indicacaoId || alvo.autorizacaoId
    ) {
      throw new ErroNegocio(
        400,
        'ENTRADA_INVALIDA',
        sobreAutorizacao
          ? 'A revogação se aplica a uma autorização: informe só a autorização.'
          : 'Esta decisão se aplica a uma pessoa: informe só a indicação.',
        {},
        { alvo: 'Alvo inválido para este tipo de decisão.' },
      );
    }

    const hoje = hojeIso();
    const feriados = await this.coworking.datasDeFeriado();
    const intimacaoEm =
      tipo === 'DESCREDENCIAMENTO' ? (entrada.intimacaoEm ?? entrada.dataDecisao!) : null;

    const decisao = await this.auditoria.emTransacao(async (tx, auditar) => {
      if (sobreAutorizacao) {
        if (!(await this.repositorio.autorizacao(alvo.autorizacaoId!, tx)))
          throw naoEncontrada('Autorização');
      } else if (!(await this.repositorio.indicacao(alvo.indicacaoId!, tx))) {
        throw naoEncontrada('Indicação');
      }

      const d = await this.repositorio.criar(
        tx,
        {
          tipo,
          indicacaoId: alvo.indicacaoId ?? null,
          autorizacaoId: alvo.autorizacaoId ?? null,
          processoSei: entrada.processoSei!.trim(),
          autoridade: entrada.autoridade!.trim(),
          dataDecisao: entrada.dataDecisao!,
          fundamentacao: entrada.fundamentacao!.trim(),
          efeitoInicio: entrada.efeitoInicio ?? null,
          suspensaoDias: tipo === 'SUSPENSAO' ? dias! : null,
          intimacaoEm,
        },
        servidorId,
      );

      // Efeito na vaga e na ocupação, na mesma transação, quando a data já chegou.
      if (entrada.efeitoInicio && entrada.efeitoInicio <= hoje) {
        if (tipo === 'DESCREDENCIAMENTO')
          await this.repositorio.liberarIndicacao(tx, alvo.indicacaoId!);
        if (tipo === 'REVOGACAO')
          await this.repositorio.liberarAutorizacao(tx, alvo.autorizacaoId!);
      }

      await auditar({
        servidorId,
        acao: 'decisao.registrar',
        entidade: sobreAutorizacao ? 'autorizacao' : 'indicacao',
        entidadeId: (sobreAutorizacao ? alvo.autorizacaoId : alvo.indicacaoId)!,
        depois: {
          decisaoId: d.id,
          tipo,
          processoSei: d.processoSei,
          efeitoInicio: entrada.efeitoInicio ?? null,
          suspensaoDias: d.suspensaoDias,
        },
      });
      return d;
    });
    return DecisoesView.decisao(decisao, this.prazo(decisao, feriados));
  }

  async listar(consulta: { pessoaId?: string; autorizacaoId?: string }) {
    const feriados = await this.coworking.datasDeFeriado();
    const linhas = consulta.pessoaId
      ? await this.repositorio.daPessoa(consulta.pessoaId)
      : await this.repositorio.daAutorizacao(consulta.autorizacaoId!);
    return linhas.map((d) => DecisoesView.decisao(d, this.prazo(d, feriados)));
  }

  // ───────── Recurso (art. 24, §§ 6º a 8º e § 14) ─────────

  async registrarRecurso(decisaoId: string, entrada: RecursoEntrada, servidorId: string) {
    const feriados = await this.coworking.datasDeFeriado();
    return this.auditoria.emTransacao(async (tx, auditar) => {
      const d = await this.exigirDescredenciamento(decisaoId, tx);
      if (d.recursos.length > 0) {
        throw new ErroNegocio(
          409,
          'RECURSO_JA_REGISTRADO',
          'Este descredenciamento já tem recurso registrado.',
        );
      }
      const prazoRecursoAte = this.prazo(d, feriados)!;
      const foraDoPrazo = entrada.protocoladoEm > prazoRecursoAte;
      const r = await this.repositorio.criar(
        tx,
        {
          tipo: 'RECURSO',
          indicacaoId: null,
          autorizacaoId: null,
          processoSei: entrada.processoSei,
          autoridade: d.autoridade,
          dataDecisao: entrada.protocoladoEm,
          fundamentacao: 'Recurso protocolado; aguardando resultado.',
          efeitoInicio: null,
          suspensaoDias: null,
          intimacaoEm: null,
          protocoladoEm: entrada.protocoladoEm,
          recursoDeId: d.id,
          recursoResultado: 'PENDENTE',
          foraDoPrazo,
        },
        servidorId,
      );
      await auditar({
        servidorId,
        acao: 'decisao.recurso_registrar',
        entidade: 'indicacao',
        entidadeId: d.indicacaoId!,
        depois: { decisaoId: d.id, recursoId: r.id, foraDoPrazo, prazoRecursoAte },
      });
      return {
        ...DecisoesView.recurso(r, prazoRecursoAte),
        ...(foraDoPrazo
          ? {
              aviso: `Recurso protocolado fora do prazo de ${PRAZO_RECURSO_DIAS_UTEIS} dias úteis (até ${prazoRecursoAte}). Foi registrado mesmo assim.`,
            }
          : {}),
      };
    });
  }

  async registrarResultado(
    decisaoId: string,
    entrada: ResultadoRecursoEntrada,
    servidorId: string,
  ) {
    const hoje = hojeIso();
    const feriados = await this.coworking.datasDeFeriado();
    return this.auditoria.emTransacao(async (tx, auditar) => {
      const d = await this.exigirDescredenciamento(decisaoId, tx);
      const recurso = d.recursos[0];
      if (!recurso) {
        throw new ErroNegocio(
          404,
          'RECURSO_NAO_ENCONTRADO',
          'Este descredenciamento não tem recurso registrado.',
        );
      }
      if (recurso.recursoResultado !== 'PENDENTE') {
        throw new ErroNegocio(
          409,
          'RECURSO_JA_JULGADO',
          'O resultado deste recurso já foi registrado.',
        );
      }
      const julgado = await this.repositorio.julgarRecurso(tx, recurso.id, entrada, servidorId);

      let restabelecida = false;
      if (entrada.resultado === 'PROVIDO')
        restabelecida = await this.restabelecer(tx, d.indicacaoId!, hoje);

      await auditar({
        servidorId,
        acao: 'decisao.recurso_resultado',
        entidade: 'indicacao',
        entidadeId: d.indicacaoId!,
        depois: {
          decisaoId: d.id,
          recursoId: recurso.id,
          resultado: entrada.resultado,
          restabelecida,
        },
      });
      return {
        ...DecisoesView.recurso(julgado, this.prazo(d, feriados)),
        restabelecida,
      };
    });
  }

  // ───────── Apoio ─────────

  /** Campos que o regimento exige em toda decisão (FR-032); devolve a lista do que falta. */
  private conferirCampos(e: DecisaoEntrada): void {
    const faltam: Record<string, string> = {};
    if (vazio(e.processoSei)) faltam.processoSei = 'Informe o processo SEI.';
    if (vazio(e.autoridade)) faltam.autoridade = 'Informe a autoridade.';
    if (!e.dataDecisao) faltam.dataDecisao = 'Informe a data da decisão.';
    if (vazio(e.fundamentacao)) faltam.fundamentacao = 'Informe a fundamentação.';
    if (e.tipo !== 'ADVERTENCIA' && !e.efeitoInicio)
      faltam.efeitoInicio = 'Informe a data de efeito.';
    if (e.tipo === 'SUSPENSAO' && e.suspensaoDias === undefined) {
      faltam.suspensaoDias = 'Informe a duração da suspensão em dias.';
    }
    if (Object.keys(faltam).length > 0) {
      throw new ErroNegocio(
        400,
        'CAMPOS_OBRIGATORIOS_DA_DECISAO',
        'Toda decisão precisa de processo SEI, autoridade, data e fundamentação.',
        {},
        faltam,
      );
    }
  }

  private async exigirDescredenciamento(
    id: string,
    tx: Parameters<DecisoesRepository['porId']>[1],
  ) {
    const d = await this.repositorio.porId(id, tx);
    if (!d) throw naoEncontrada('Decisão');
    if (d.tipo !== 'DESCREDENCIAMENTO') {
      throw new ErroNegocio(
        409,
        'DECISAO_NAO_E_DESCREDENCIAMENTO',
        'Só o descredenciamento admite recurso.',
      );
    }
    return d;
  }

  /** Último dia do prazo de recurso: 10 dias úteis depois da intimação (ou da decisão). */
  private prazo(
    d: { tipo: string; intimacaoEm: Date | null; dataDecisao: Date },
    feriados: ReadonlySet<string>,
  ): string | null {
    if (d.tipo !== 'DESCREDENCIAMENTO') return null;
    return somarDiasUteis(
      deData(d.intimacaoEm ?? d.dataDecisao),
      PRAZO_RECURSO_DIAS_UTEIS,
      feriados,
    );
  }

  /**
   * Recurso provido: a pessoa volta à situação anterior se a vigência continuar (art. 24, § 8º).
   * Devolve a vaga e a ocupação; não restabelece o que já terminou, foi retirado ou revogado.
   */
  private async restabelecer(
    tx: Parameters<DecisoesRepository['porId']>[1] & object,
    indicacaoId: string,
    hoje: string,
  ): Promise<boolean> {
    const i = await this.repositorio.indicacao(indicacaoId, tx);
    if (!i || i.situacaoBase !== 'APROVADA') return false;
    const a = i.autorizacao;
    const vigenciaContinua =
      deData(a.fim) >= hoje &&
      (!a.encerradaEm || deData(a.encerradaEm) > hoje) &&
      (!i.retiradaEm || deData(i.retiradaEm) > hoje) &&
      !(await this.repositorio.revogadaAte(tx, a.id, hoje));
    if (!vigenciaContinua || (i.ocupaVaga && i.ocupacao)) return false;
    if (await this.repositorio.outraOcupacao(tx, i.pessoaId, i.id)) {
      throw new ErroNegocio(
        409,
        'PESSOA_JA_EM_AUTORIZACAO_VIGENTE',
        'A pessoa já está em outra autorização vigente; resolva isso antes de registrar o resultado.',
      );
    }
    await this.repositorio.restaurarIndicacao(tx, i.pessoaId, i.id, hoje);
    return true;
  }
}
