import type {
  DesistenciaEntrada,
  RenovacaoEntrada,
  RevisaoModalidadeEntrada,
  SubstituicaoEntrada,
} from '@coworking/contratos';
import { Injectable } from '@nestjs/common';
import { AuditoriaService } from '../../comum/auditoria/auditoria.service.js';
import { hojeIso } from '../../comum/config/ambiente.js';
import { ErroNegocio } from '../../comum/erros/erro-negocio.js';
import { deData } from '../../comum/validacao.js';
import { EditaisService } from '../editais/editais.service.js';
import { PessoasService } from '../pessoas/pessoas.service.js';
import { AutorizacoesRepository } from './autorizacoes.repository.js';
import { AutorizacoesService } from './autorizacoes.service.js';
import { AutorizacoesView } from './autorizacoes.view.js';
import { type RevisaoDatada, modalidadeEm } from './modalidade-vigente.js';
import { diasEntre, somarDias } from './situacao.js';

const naoEncontrada = (o: string) => new ErroNegocio(404, 'NAO_ENCONTRADO', `${o} não encontrada.`);

type AutorizacaoParaMudanca = NonNullable<
  Awaited<ReturnType<AutorizacoesRepository['paraMudanca']>>
>;

/** Datas das revisões no formato da função pura de modalidade em vigor. */
function datadas(a: AutorizacaoParaMudanca): RevisaoDatada[] {
  return a.revisoes.map((r) => ({
    efeitoEm: deData(r.efeitoEm),
    modalidadeAnteriorId: r.modalidadeAnteriorId,
    modalidadeNovaId: r.modalidadeNovaId,
  }));
}

/**
 * Mudanças numa autorização já emitida (US4): revisão de modalidade, renovação, substituição de
 * pessoa, desistência e a lista das que vencem. Todas gravam com auditoria na mesma transação.
 */
@Injectable()
export class MudancasService {
  constructor(
    private readonly repositorio: AutorizacoesRepository,
    private readonly auditoria: AuditoriaService,
    private readonly editais: EditaisService,
    private readonly pessoas: PessoasService,
    private readonly autorizacoes: AutorizacoesService,
  ) {}

  private async carregar(id: string): Promise<AutorizacaoParaMudanca> {
    const a = await this.repositorio.paraMudanca(id);
    if (!a) throw naoEncontrada('Autorização');
    return a;
  }

  private emAndamento(a: { fim: Date; encerradaEm: Date | null }, hoje: string) {
    if (deData(a.fim) < hoje || (a.encerradaEm && deData(a.encerradaEm) <= hoje)) {
      throw new ErroNegocio(422, 'AUTORIZACAO_ENCERRADA', 'A autorização já terminou.');
    }
  }

  // ───────── Revisão de modalidade (FR-024) ─────────
  async revisarModalidade(id: string, entrada: RevisaoModalidadeEntrada, servidorId: string) {
    const hoje = hojeIso();
    const previa = await this.carregar(id);
    this.emAndamento(previa, hoje);
    if (!previa.editalId || !previa.modalidadeId) {
      throw new ErroNegocio(
        422,
        'REVISAO_INVALIDA',
        'Só autorizações de edital têm modalidade para revisar.',
      );
    }
    const edital = await this.editais.obterEdital(previa.editalId);
    const nova = edital.modalidades.find((m) => m.id === entrada.modalidadeNovaId);
    if (!nova) {
      throw new ErroNegocio(
        422,
        'MODALIDADE_DE_OUTRO_EDITAL',
        'A modalidade não pertence ao edital da autorização.',
      );
    }

    return this.auditoria.emTransacao(async (tx, auditar) => {
      await this.repositorio.travar({ editalId: previa.editalId! }, tx);
      const a = (await this.repositorio.paraMudanca(id, tx))!;
      this.emAndamento(a, hoje);
      const revisoes = datadas(a);
      const ultimo = revisoes[revisoes.length - 1];
      if (
        entrada.efeitoEm < deData(a.inicio) ||
        entrada.efeitoEm > deData(a.fim) ||
        (ultimo && entrada.efeitoEm <= ultimo.efeitoEm)
      ) {
        throw new ErroNegocio(
          422,
          'REVISAO_INVALIDA',
          'A data de efeito deve ficar dentro da vigência e depois da revisão anterior.',
        );
      }
      const atual = modalidadeEm(a.modalidadeId, revisoes, entrada.efeitoEm)!;
      if (atual === nova.id) {
        throw new ErroNegocio(
          422,
          'REVISAO_INVALIDA',
          'A autorização já está nessa modalidade na data informada.',
        );
      }
      // As pessoas que ocupam vaga passam a ocupar a da nova modalidade: ela precisa comportá-las.
      const ocupando = await this.repositorio.contarOcupandoNaAutorizacao(id, hoje, tx);
      const naNova = await this.repositorio.contarVagas({ modalidadeId: nova.id }, hoje, tx);
      if (naNova + ocupando > nova.vagas) {
        throw new ErroNegocio(
          409,
          'SEM_VAGAS',
          'A nova modalidade não tem vagas para as pessoas desta autorização.',
        );
      }
      const revisao = await this.repositorio.criarRevisao(
        {
          autorizacaoId: id,
          modalidadeAnteriorId: atual,
          modalidadeNovaId: nova.id,
          efeitoEm: entrada.efeitoEm,
          motivo: entrada.motivo,
        },
        servidorId,
        tx,
      );
      // A contagem de vagas lê `modalidade_id`; a de acesso lê as revisões e não espera o worker.
      if (entrada.efeitoEm <= hoje) {
        await this.repositorio.definirModalidade(id, nova.id, servidorId, tx);
      }
      const view = {
        id: revisao.id,
        autorizacaoId: id,
        modalidadeAnteriorId: atual,
        modalidadeNovaId: nova.id,
        efeitoEm: entrada.efeitoEm,
        motivo: entrada.motivo,
      };
      await auditar({
        servidorId,
        acao: 'autorizacao.revisar_modalidade',
        entidade: 'autorizacao',
        entidadeId: id,
        depois: view,
      });
      return view;
    });
  }

  // ───────── Renovação (FR-025) ─────────
  async renovar(id: string, entrada: RenovacaoEntrada, servidorId: string) {
    const hoje = hojeIso();
    const previa = await this.carregar(id);
    this.emAndamento(previa, hoje);
    if (previa.renovacoes.length > 0) {
      throw new ErroNegocio(409, 'AUTORIZACAO_JA_RENOVADA', 'Esta autorização já foi renovada.');
    }
    if (!previa.editalId) {
      throw new ErroNegocio(
        422,
        'EDITAL_NAO_PERMITE_RENOVACAO',
        'Autorizações de ação não são renovadas; emita uma nova.',
      );
    }
    const edital = await this.editais.obterEdital(previa.editalId);
    if (!edital.permiteRenovacao) {
      throw new ErroNegocio(
        422,
        'EDITAL_NAO_PERMITE_RENOVACAO',
        'O edital não permite renovar autorizações.',
      );
    }
    const novoInicio = somarDias(deData(previa.fim), 1);
    if (entrada.novoFim < novoInicio) {
      throw new ErroNegocio(
        422,
        'RENOVACAO_INVALIDA',
        'O novo fim deve ser depois do término da autorização atual.',
      );
    }

    // Titular da nova autorização: o mesmo, ou a organização quando o edital exige PJ (art. 18).
    let titularOrganizacaoId = previa.titularOrganizacaoId;
    let titularPessoaId = previa.titularPessoaId;
    if (titularPessoaId && (edital.exigePjRenovacaoPf || entrada.titularPjId)) {
      const pj = entrada.titularPjId;
      if (!pj || !(await this.repositorio.pessoaVinculada(pj, titularPessoaId, hoje))) {
        throw new ErroNegocio(
          422,
          'EDITAL_EXIGE_PJ',
          'O edital exige que a renovação seja feita por uma organização (PJ) à qual o titular esteja vinculado.',
        );
      }
      titularOrganizacaoId = pj;
      titularPessoaId = null;
    }

    return this.auditoria.emTransacao(async (tx, auditar) => {
      await this.repositorio.travar({ editalId: previa.editalId! }, tx);
      const a = (await this.repositorio.paraMudanca(id, tx))!;
      if (a.renovacoes.length > 0) {
        throw new ErroNegocio(409, 'AUTORIZACAO_JA_RENOVADA', 'Esta autorização já foi renovada.');
      }
      this.emAndamento(a, hoje);
      if (await this.repositorio.temRevogacao(a.id, tx)) {
        throw new ErroNegocio(
          409,
          'AUTORIZACAO_REVOGADA',
          'A autorização foi revogada por interesse público e não pode ser renovada.',
        );
      }

      const modalidadeId = modalidadeEm(a.modalidadeId, datadas(a), deData(a.fim));
      const nova = await this.repositorio.criar(
        {
          titularPessoaId,
          titularOrganizacaoId,
          editalId: a.editalId,
          modalidadeId,
          acaoId: null,
          inicio: novoInicio,
          fim: entrada.novoFim,
          renovadaDeId: a.id,
        },
        servidorId,
        tx,
      );

      // Aprovadas e não retiradas até o fim passam à nova sem fila; ficam de fora as descredenciadas
      // (FR-025). Autorização revogada nem chega aqui.
      const descredenciadas = await this.repositorio.indicacoesDescredenciadas(a.id, tx);
      const elegiveis = a.indicacoes.filter(
        (i) =>
          i.situacaoBase === 'APROVADA' &&
          i.ocupaVaga &&
          !descredenciadas.has(i.id) &&
          (i.retiradaEm === null || deData(i.retiradaEm) > deData(a.fim)),
      );
      for (const antiga of elegiveis) {
        const copia = await this.repositorio.criarIndicacaoRenovada(
          antiga,
          nova.id,
          servidorId,
          tx,
        );
        for (const aceite of antiga.aceites.filter((x) => x.situacao !== 'RECUSADO')) {
          await this.repositorio.copiarAceite(aceite, copia.id, servidorId, tx);
        }
        await this.repositorio.transferirOcupacao(antiga.id, copia.id, tx);
        await this.repositorio.liberarIndicacao(antiga.id, tx);
      }
      await this.autorizacoes.conferirVagas(nova, hoje, tx, 1);

      const view = AutorizacoesView.autorizacao((await this.repositorio.porId(nova.id, tx))!);
      await auditar({
        servidorId,
        acao: 'autorizacao.renovar',
        entidade: 'autorizacao',
        entidadeId: nova.id,
        depois: { ...view, renovadaDeId: a.id, pessoasTransferidas: elegiveis.length },
      });
      return view;
    });
  }

  // ───────── Substituição de pessoa (FR-026) ─────────
  async substituir(indicacaoId: string, entrada: SubstituicaoEntrada, servidorId: string) {
    const hoje = hojeIso();
    const i = await this.repositorio.indicacaoPorId(indicacaoId);
    if (!i) throw naoEncontrada('Indicação');
    const a = i.autorizacao;
    const naoSubstituivel = (m: string) => new ErroNegocio(422, 'INDICACAO_NAO_SUBSTITUIVEL', m);
    if (
      (i.situacaoBase !== 'APROVADA' && i.situacaoBase !== 'AGUARDANDO_APROVACAO') ||
      i.retiradaEm !== null
    ) {
      throw naoSubstituivel('Só uma indicação em andamento pode ser substituída.');
    }
    if (entrada.pessoaEntraId === i.pessoaId) {
      throw naoSubstituivel('A pessoa que entra deve ser diferente da que sai.');
    }
    this.emAndamento(a, hoje);
    if (entrada.dataSaida < hoje || entrada.dataSaida > deData(a.fim)) {
      throw naoSubstituivel('A data de saída deve ser entre hoje e o fim da autorização.');
    }
    await this.autorizacoes.validarIndicacao(a.id, entrada.pessoaEntraId, hoje);

    return this.auditoria.emTransacao(async (tx, auditar) => {
      await this.repositorio.retirar(i.id, entrada.dataSaida, servidorId, tx);
      if (entrada.dataSaida <= hoje) {
        await this.repositorio.removerOcupacao(i.id, tx);
        await this.repositorio.liberarIndicacao(i.id, tx);
      }
      await auditar({
        servidorId,
        acao: 'indicacao.substituir',
        entidade: 'indicacao',
        entidadeId: i.id,
        depois: { retiradaEm: entrada.dataSaida, pessoaEntraId: entrada.pessoaEntraId },
      });
      const entrou = await this.autorizacoes.gravarIndicacao(
        a.id,
        entrada.pessoaEntraId,
        servidorId,
        tx,
        auditar,
      );
      const saiu = AutorizacoesView.indicacao((await this.repositorio.indicacaoPorId(i.id, tx))!);
      return { saiu, entrou };
    });
  }

  // ───────── Desistência do titular (FR-027) ─────────
  async desistir(id: string, entrada: DesistenciaEntrada, servidorId: string) {
    const hoje = hojeIso();
    const previa = await this.carregar(id);
    this.emAndamento(previa, hoje);
    if (entrada.data < deData(previa.inicio) || entrada.data > deData(previa.fim)) {
      throw new ErroNegocio(
        422,
        'DESISTENCIA_INVALIDA',
        'A data da desistência deve ficar dentro da vigência.',
      );
    }
    return this.auditoria.emTransacao(async (tx, auditar) => {
      await this.repositorio.encerrar(id, entrada.data, entrada.motivo, servidorId, tx);
      let liberadas = 0;
      if (entrada.data <= hoje) {
        liberadas = await this.repositorio.liberarIndicacoesDaAutorizacao(id, tx);
      }
      const view = AutorizacoesView.autorizacao((await this.repositorio.porId(id, tx))!);
      await auditar({
        servidorId,
        acao: 'autorizacao.desistir',
        entidade: 'autorizacao',
        entidadeId: id,
        depois: { ...view, motivoEncerramento: entrada.motivo, vagasLiberadas: liberadas },
      });
      return view;
    });
  }

  // ───────── Vencimentos (FR-023) ─────────
  async aVencer(dias: number) {
    const hoje = hojeIso();
    const lista = await this.repositorio.aVencer(hoje, somarDias(hoje, dias));
    return lista.map((a) => {
      const fim = deData(a.fim);
      const diasRestantes = diasEntre(hoje, fim);
      return {
        autorizacaoId: a.id,
        titular: a.titularPessoa
          ? { tipo: 'PESSOA', nome: a.titularPessoa.nomeSocial ?? a.titularPessoa.nomeCompleto }
          : {
              tipo: 'ORGANIZACAO',
              nome: a.titularOrganizacao?.nomeFantasia ?? a.titularOrganizacao?.razaoSocial ?? '',
            },
        edital: a.edital ? `${a.edital.numero}/${a.edital.ano}` : null,
        vinculo: a.modalidade?.nome ?? a.acao?.nome ?? null,
        inicio: deData(a.inicio),
        fim,
        diasRestantes,
        pessoasAprovadas: a._count.indicacoes,
      };
    });
  }
}
