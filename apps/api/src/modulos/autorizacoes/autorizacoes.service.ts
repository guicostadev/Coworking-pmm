import type {
  ConsultaAutorizacoes,
  DecisaoIndicacao,
  NovaAutorizacao,
  NovaIndicacao,
} from '@coworking/contratos';
import { Injectable } from '@nestjs/common';
import {
  AuditoriaService,
  type EventoAuditoria,
  type Tx,
} from '../../comum/auditoria/auditoria.service.js';
import { hojeIso } from '../../comum/config/ambiente.js';
import { ErroNegocio } from '../../comum/erros/erro-negocio.js';
import { ehViolacaoDeUnicidade } from '../../comum/prisma/erros.js';
import { deData } from '../../comum/validacao.js';
import { EditaisService } from '../editais/editais.service.js';
import { PessoasService } from '../pessoas/pessoas.service.js';
import { AutorizacoesRepository, type FiltroVagas } from './autorizacoes.repository.js';
import { AutorizacoesView } from './autorizacoes.view.js';
import { historicoDeDecisoes } from './situacao-pessoa.js';
import { somarDias } from './situacao.js';

const naoEncontrada = (o: string) => new ErroNegocio(404, 'NAO_ENCONTRADO', `${o} não encontrada.`);

/** Soma meses a uma data civil, sem passar do último dia do mês de destino. */
function somarMeses(data: string, meses: number): string {
  const [a, m, d] = data.split('-').map(Number) as [number, number, number];
  const alvo = new Date(Date.UTC(a, m - 1 + meses, 1));
  const ultimo = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate();
  alvo.setUTCDate(Math.min(d, ultimo));
  return alvo.toISOString().slice(0, 10);
}

@Injectable()
export class AutorizacoesService {
  constructor(
    private readonly repositorio: AutorizacoesRepository,
    private readonly auditoria: AuditoriaService,
    private readonly editais: EditaisService,
    private readonly pessoas: PessoasService,
  ) {}

  // ───────── Emissão (FR-016) ─────────
  async emitir(entrada: NovaAutorizacao, servidorId: string) {
    const hoje = hojeIso();
    const { titular, vinculo } = entrada;
    if (titular.pessoaId) await this.pessoas.garantirExiste(titular.pessoaId);
    if (
      titular.organizacaoId &&
      !(await this.repositorio.organizacaoExiste(titular.organizacaoId))
    ) {
      throw naoEncontrada('Organização');
    }

    const inicio = entrada.inicio ?? hoje;
    let fim: string;
    let editalId: string | null = null;
    let modalidadeId: string | null = null;
    let acaoId: string | null = null;

    if (vinculo.acaoId) {
      const acao = await this.editais.obterAcao(vinculo.acaoId);
      if (acao.periodoFim < hoje) {
        throw new ErroNegocio(
          422,
          'ACAO_ENCERRADA',
          'A ação já terminou e não aceita autorizações.',
        );
      }
      acaoId = acao.id;
      fim = entrada.fim ?? acao.periodoFim;
      if (inicio < acao.periodoInicio || fim > acao.periodoFim) {
        throw new ErroNegocio(
          422,
          'VIGENCIA_INVALIDA',
          'A vigência deve ficar dentro do período da ação.',
        );
      }
    } else {
      const edital = await this.editais.obterEdital(vinculo.editalId!);
      if (edital.vigenciaFim < hoje) {
        throw new ErroNegocio(
          422,
          'EDITAL_ENCERRADO',
          'O edital já terminou e não aceita autorizações.',
        );
      }
      const modalidade = edital.modalidades.find((m) => m.id === vinculo.modalidadeId);
      if (!modalidade) {
        throw new ErroNegocio(
          422,
          'MODALIDADE_DE_OUTRO_EDITAL',
          'A modalidade não pertence ao edital informado.',
        );
      }
      editalId = edital.id;
      modalidadeId = modalidade.id;
      fim = entrada.fim ?? somarDias(somarMeses(inicio, edital.vigenciaPadraoMeses), -1);
    }
    if (fim < inicio) {
      throw new ErroNegocio(422, 'VIGENCIA_INVALIDA', 'O fim deve ser depois do início.');
    }

    return this.auditoria.emTransacao(async (tx, auditar) => {
      const a = await this.repositorio.criar(
        {
          titularPessoaId: titular.pessoaId ?? null,
          titularOrganizacaoId: titular.organizacaoId ?? null,
          editalId,
          modalidadeId,
          acaoId,
          inicio,
          fim,
        },
        servidorId,
        tx,
      );
      const view = AutorizacoesView.autorizacao(a);
      await auditar({
        servidorId,
        acao: 'autorizacao.emitir',
        entidade: 'autorizacao',
        entidadeId: a.id,
        depois: view,
      });
      return view;
    });
  }

  async listar(consulta: ConsultaAutorizacoes) {
    const { itens, total } = await this.repositorio.listar(consulta);
    return AutorizacoesView.lista(itens, total, consulta.pagina);
  }

  async opcoesDeEmissao() {
    return AutorizacoesView.opcoes(await this.repositorio.opcoesDeEmissao(hojeIso()));
  }

  /** Alerta de histórico da organização (FR-015): revogação das suas autorizações ou descredenciamento de indicados. */
  async historicoDaOrganizacao(organizacaoId: string) {
    const autorizacoes = await this.repositorio.decisoesDaOrganizacao(organizacaoId);
    return historicoDeDecisoes(
      autorizacoes.flatMap((a) =>
        (a.indicacoes.length > 0 ? a.indicacoes : [{ decisoes: [] }]).map((i) => ({
          decisoes: i.decisoes,
          autorizacao: { decisoes: a.decisoes },
        })),
      ),
    );
  }

  async obter(id: string) {
    const a = await this.repositorio.porId(id);
    if (!a) throw naoEncontrada('Autorização');
    return AutorizacoesView.autorizacao(a);
  }

  // ───────── Indicação (FR-017) ─────────
  async indicar(autorizacaoId: string, entrada: NovaIndicacao, servidorId: string) {
    const hoje = hojeIso();
    await this.validarIndicacao(autorizacaoId, entrada.pessoaId, hoje);
    try {
      const indicacao = await this.auditoria.emTransacao((tx, auditar) =>
        this.gravarIndicacao(autorizacaoId, entrada.pessoaId, servidorId, tx, auditar),
      );
      // Alerta de histórico (FR-015): a indicação já foi feita; o alerta só informa.
      const historico = historicoDeDecisoes(
        await this.repositorio.indicacoesParaSituacao(entrada.pessoaId),
      );
      return { ...indicacao, alertaHistorico: historico.length > 0 ? historico : null };
    } catch (e) {
      if (ehViolacaoDeUnicidade(e)) throw this.jaIndicada();
      throw e;
    }
  }

  private jaIndicada() {
    return new ErroNegocio(
      409,
      'PESSOA_JA_INDICADA',
      'A pessoa já foi indicada nesta autorização.',
    );
  }

  /** Regras de leitura da indicação (fora da transação); também usadas pela substituição. */
  async validarIndicacao(autorizacaoId: string, pessoaId: string, hoje: string) {
    const autorizacao = await this.repositorio.porId(autorizacaoId);
    if (!autorizacao) throw naoEncontrada('Autorização');
    const fim = deData(autorizacao.fim);
    if (fim < hoje || (autorizacao.encerradaEm && deData(autorizacao.encerradaEm) <= hoje)) {
      throw new ErroNegocio(
        422,
        'AUTORIZACAO_ENCERRADA',
        'A autorização terminou e não aceita novas indicações.',
      );
    }
    const pessoa = await this.pessoas.paraIndicacao(pessoaId, hoje);

    if (pessoa.situacaoCadastro === 'AGUARDANDO_TERMO_RESPONSAVEL') {
      throw new ErroNegocio(
        422,
        'PESSOA_AGUARDA_TERMO_RESPONSAVEL',
        'A pessoa é menor de 18 anos e o termo do responsável ainda não foi registrado.',
      );
    }
    if (pessoa.situacaoCadastro !== 'COMPLETO') {
      throw new ErroNegocio(
        422,
        'PESSOA_NAO_PODE_SER_INDICADA',
        'O cadastro da pessoa não permite indicação.',
      );
    }
    if (autorizacao.editalId) {
      const edital = await this.editais.obterEdital(autorizacao.editalId);
      if (pessoa.menor && !edital.aceitaMenores) {
        throw new ErroNegocio(
          422,
          'MENOR_NAO_ACEITO_NO_EDITAL',
          'O edital não aceita menores de 18 anos.',
        );
      }
      if (edital.idadeMinima && pessoa.idade < edital.idadeMinima) {
        throw new ErroNegocio(
          422,
          'IDADE_ABAIXO_DO_MINIMO',
          `O edital exige idade mínima de ${edital.idadeMinima} anos.`,
        );
      }
    }
    await this.conferirTitular(autorizacao, pessoaId, hoje);
  }

  /** Grava a indicação na transação de quem chamou (indicação avulsa ou substituição). */
  async gravarIndicacao(
    autorizacaoId: string,
    pessoaId: string,
    servidorId: string,
    tx: Tx,
    auditar: (e: EventoAuditoria) => Promise<void>,
  ) {
    const hoje = hojeIso();
    // Libera antes as ocupações que já venceram (data ou retirada), para a chave não bloquear.
    await this.liberarVencidas(pessoaId, hoje, tx);
    if (await this.repositorio.ocupacaoDaPessoa(pessoaId, tx)) throw this.jaEmAutorizacao();
    if (await this.repositorio.indicacaoDaPessoa(autorizacaoId, pessoaId, tx))
      throw this.jaIndicada();
    const i = await this.repositorio.criarIndicacao(autorizacaoId, pessoaId, servidorId, tx);
    const view = AutorizacoesView.indicacao(i);
    await auditar({
      servidorId,
      acao: 'indicacao.criar',
      entidade: 'indicacao',
      entidadeId: i.id,
      depois: view,
    });
    return view;
  }

  /** Pessoa só entra se for o titular (PF) ou tiver vínculo em vigor com a organização titular. */
  private async conferirTitular(
    a: { titularPessoaId: string | null; titularOrganizacaoId: string | null },
    pessoaId: string,
    hoje: string,
  ) {
    const ok = a.titularPessoaId
      ? a.titularPessoaId === pessoaId
      : await this.repositorio.pessoaVinculada(a.titularOrganizacaoId!, pessoaId, hoje);
    if (!ok) {
      throw new ErroNegocio(
        422,
        'PESSOA_NAO_VINCULADA_AO_TITULAR',
        'A pessoa não tem vínculo com o titular da autorização.',
      );
    }
  }

  private jaEmAutorizacao() {
    return new ErroNegocio(
      409,
      'PESSOA_JA_EM_AUTORIZACAO_VIGENTE',
      'A pessoa já está em outra autorização vigente.',
    );
  }

  /** Remove a ocupação da pessoa se a indicação já terminou, foi retirada ou encerrada. */
  private async liberarVencidas(pessoaId: string, hoje: string, tx: Tx) {
    const o = await this.repositorio.ocupacaoDaPessoa(pessoaId, tx);
    if (!o) return;
    const indicacao = o.indicacao;
    const a = indicacao.autorizacao;
    const terminou =
      deData(a.fim) < hoje ||
      (a.encerradaEm !== null && deData(a.encerradaEm) <= hoje) ||
      (indicacao.retiradaEm !== null && deData(indicacao.retiradaEm) <= hoje);
    if (!terminou) return;
    await this.repositorio.removerOcupacao(indicacao.id, tx);
    await this.repositorio.liberarIndicacao(indicacao.id, tx);
  }

  // ───────── Decisão do Autorizador (FR-017, FR-018, FR-019) ─────────
  async decidir(indicacaoId: string, entrada: DecisaoIndicacao, servidorId: string) {
    const hoje = hojeIso();
    // Leitura prévia só para saber o que travar; o estado é conferido de novo dentro da transação.
    const previa = await this.repositorio.indicacaoPorId(indicacaoId);
    if (!previa) throw naoEncontrada('Indicação');
    const a = previa.autorizacao;
    const alvo = a.editalId ? { editalId: a.editalId } : { acaoId: a.acaoId! };

    try {
      return await this.auditoria.emTransacao(async (tx, auditar) => {
        await this.repositorio.travar(alvo, tx);
        const i = await this.repositorio.indicacaoPorId(indicacaoId, tx);
        if (!i) throw naoEncontrada('Indicação');
        if (i.situacaoBase !== 'AGUARDANDO_APROVACAO') {
          throw new ErroNegocio(409, 'INDICACAO_JA_DECIDIDA', 'Esta indicação já foi decidida.');
        }
        const antes = AutorizacoesView.indicacao(i);

        if (entrada.decisao === 'RECUSAR') {
          const r = await this.repositorio.recusar(indicacaoId, entrada.motivo!, servidorId, tx);
          const view = AutorizacoesView.indicacao(r);
          await auditar({
            servidorId,
            acao: 'indicacao.recusar',
            entidade: 'indicacao',
            entidadeId: indicacaoId,
            antes,
            depois: view,
          });
          return view;
        }

        const fimAutorizacao = deData(i.autorizacao.fim);
        if (fimAutorizacao < hoje) {
          throw new ErroNegocio(422, 'AUTORIZACAO_ENCERRADA', 'A autorização já terminou.');
        }
        await this.liberarVencidas(i.pessoaId, hoje, tx);
        if (await this.repositorio.ocupacaoDaPessoa(i.pessoaId, tx)) throw this.jaEmAutorizacao();
        await this.conferirVagas(i.autorizacao, hoje, tx);

        const r = await this.repositorio.aprovar(indicacaoId, servidorId, tx);
        await this.repositorio.criarOcupacao(i.pessoaId, indicacaoId, hoje, tx);
        const view = AutorizacoesView.indicacao(r);
        await auditar({
          servidorId,
          acao: 'indicacao.aprovar',
          entidade: 'indicacao',
          entidadeId: indicacaoId,
          antes,
          depois: view,
        });
        return view;
      });
    } catch (e) {
      // A chave primária de `ocupacao_vigente` pegou a corrida entre duas aprovações da mesma pessoa.
      if (ehViolacaoDeUnicidade(e)) throw this.jaEmAutorizacao();
      throw e;
    }
  }

  /** Aprovar uma pessoa a mais não pode passar das vagas da modalidade (ou ação) nem do edital. */
  async conferirVagas(
    a: { editalId: string | null; modalidadeId: string | null; acaoId: string | null },
    hoje: string,
    tx: Tx,
    /** 0 antes de aprovar mais uma pessoa; 1 para conferir o total já gravado (renovação). */
    gravado = 0,
  ) {
    const semVagas = () =>
      new ErroNegocio(409, 'SEM_VAGAS', 'Não há vagas disponíveis para aprovar esta pessoa.');
    if (a.acaoId) {
      const acao = await this.editais.obterAcao(a.acaoId);
      const filtro: FiltroVagas = { acaoId: a.acaoId };
      if ((await this.repositorio.contarVagas(filtro, hoje, tx)) >= acao.vagas + gravado)
        throw semVagas();
      return;
    }
    const edital = await this.editais.obterEdital(a.editalId!);
    const modalidade = edital.modalidades.find((m) => m.id === a.modalidadeId);
    const naModalidade = await this.repositorio.contarVagas(
      { modalidadeId: a.modalidadeId! },
      hoje,
      tx,
    );
    if (!modalidade || naModalidade >= modalidade.vagas + gravado) throw semVagas();
    const noEdital = await this.repositorio.contarVagas({ editalId: a.editalId! }, hoje, tx);
    if (noEdital >= edital.vagasTotal + gravado) throw semVagas();
  }

  // ───────── Desligamento de vínculo (FR-009) ─────────
  /**
   * Retira as indicações da pessoa nas autorizações da organização, na data do desligamento.
   * Roda na transação de quem chamou. Devolve quantas foram retiradas.
   */
  async retirarPorDesligamento(
    organizacaoId: string,
    pessoaId: string,
    data: string,
    servidorId: string,
    tx: Tx,
    auditar: (e: EventoAuditoria) => Promise<void>,
  ): Promise<number> {
    const hoje = hojeIso();
    const abertas = await this.repositorio.indicacoesAbertasNaOrganizacao(
      organizacaoId,
      pessoaId,
      tx,
    );
    for (const i of abertas) {
      await this.repositorio.retirar(i.id, data, servidorId, tx);
      if (data <= hoje) {
        await this.repositorio.removerOcupacao(i.id, tx);
        await this.repositorio.liberarIndicacao(i.id, tx);
      }
      await auditar({
        servidorId,
        acao: 'indicacao.retirar',
        entidade: 'indicacao',
        entidadeId: i.id,
        depois: { motivo: 'desligamento do vínculo', retiradaEm: data },
      });
    }
    return abertas.length;
  }
}
