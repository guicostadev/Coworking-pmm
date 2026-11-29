import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { hojeIso } from '../../comum/config/ambiente.js';
import { CanalNotificacao } from '../../comum/notificacoes/canal-notificacao.js';
import { deData } from '../../comum/validacao.js';
import { diasEntre, somarDias } from '../autorizacoes/situacao.js';
import { ManutencaoRepository } from './manutencao.repository.js';

/**
 * Rotinas de manutenção. As regras de vaga e de acesso não dependem delas (usam datas), então o
 * atraso ou a falha de uma execução não libera nem bloqueia ninguém indevidamente.
 */
@Injectable()
export class ManutencaoService {
  private readonly log = new Logger(ManutencaoService.name);

  /** Faltando quantos dias para o fim o Autorizador recebe o aviso (FR-023). */
  static readonly PRAZOS_DE_AVISO = [30, 15, 7, 1];

  constructor(
    private readonly repositorio: ManutencaoRepository,
    private readonly canal: CanalNotificacao,
  ) {}

  /** Todo dia às 00:05 (FR-018, FR-019, FR-023). */
  @Cron('5 0 * * *', { name: 'liberarOcupacoesVencidas', timeZone: 'America/Sao_Paulo' })
  async liberarOcupacoesVencidas(hoje: string = hojeIso()) {
    const r = await this.repositorio.liberarOcupacoesVencidas(hoje);
    this.log.log(`ocupações liberadas: ${r.ocupacoes}; indicações sem vaga: ${r.indicacoes}`);
    return r;
  }

  /** De hora em hora (FR-020). */
  @Cron('0 * * * *', { name: 'limparCodigosExpirados', timeZone: 'America/Sao_Paulo' })
  async limparCodigosExpirados(agora: Date = new Date()) {
    const apagados = await this.repositorio.apagarCodigosExpirados(agora);
    this.log.log(`códigos expirados apagados: ${apagados}`);
    return apagados;
  }

  /** Todo dia às 00:06: a modalidade revisada passa a valer na contagem de vagas (FR-024). */
  @Cron('6 0 * * *', { name: 'aplicarRevisoesDeModalidade', timeZone: 'America/Sao_Paulo' })
  async aplicarRevisoesDeModalidade(hoje: string = hojeIso()) {
    const n = await this.repositorio.aplicarRevisoesVigentes(hoje);
    this.log.log(`autorizações com modalidade revisada aplicada: ${n}`);
    return n;
  }

  /** Todo dia às 00:07: decisões que entraram em vigor liberam a ocupação e a vaga (FR-030, FR-031). */
  @Cron('7 0 * * *', { name: 'aplicarEfeitosDeDecisoes', timeZone: 'America/Sao_Paulo' })
  async aplicarEfeitosDeDecisoes(hoje: string = hojeIso()) {
    const r = await this.repositorio.aplicarEfeitosDeDecisoes(hoje);
    this.log.log(`indicações liberadas por decisão administrativa: ${r.liberadas}`);
    return r;
  }

  /**
   * Todo dia às 07:00: um e-mail por Autorizador com as autorizações que terminam em 30, 15, 7 ou
   * 1 dia e ainda não foram renovadas nem encerradas (FR-023). Falha de envio de um destinatário
   * não impede os demais.
   */
  @Cron('0 7 * * *', { name: 'avisarAVencer', timeZone: 'America/Sao_Paulo' })
  async avisarAVencer(hoje: string = hojeIso()) {
    const datas = ManutencaoService.PRAZOS_DE_AVISO.map((d) => somarDias(hoje, d));
    const lista = await this.repositorio.autorizacoesQueTerminamEm(datas);
    if (lista.length === 0) return { destinatarios: 0, autorizacoes: 0 };
    const destinatarios = await this.repositorio.emailsDeQuemAprovaMudancas();

    const linhas = lista.map((a) => {
      const fim = deData(a.fim);
      const titular = a.titularPessoa
        ? (a.titularPessoa.nomeSocial ?? a.titularPessoa.nomeCompleto)
        : (a.titularOrganizacao?.nomeFantasia ?? a.titularOrganizacao?.razaoSocial ?? '');
      const vinculo = a.modalidade?.nome ?? a.acao?.nome ?? '';
      const edital = a.edital ? ` (edital ${a.edital.numero}/${a.edital.ano})` : '';
      return `- ${titular}: ${vinculo}${edital}, termina em ${fim} (${diasEntre(hoje, fim)} dia(s))`;
    });
    const texto = [
      'As autorizações abaixo terminam em breve e ainda não foram renovadas:',
      '',
      ...linhas,
      '',
      'Abra o painel para renovar, revisar ou encerrar cada uma.',
    ].join('\n');

    let enviados = 0;
    for (const para of destinatarios) {
      try {
        await this.canal.enviar({ para, assunto: 'Autorizações perto do fim da vigência', texto });
        enviados++;
      } catch {
        this.log.warn('falha ao enviar o aviso de vencimento a um destinatário');
      }
    }
    this.log.log(`aviso de vencimento: ${lista.length} autorização(ões), ${enviados} e-mail(s)`);
    return { destinatarios: enviados, autorizacoes: lista.length };
  }
}
