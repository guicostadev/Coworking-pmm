import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { hojeIso } from '../../comum/config/ambiente.js';
import { ManutencaoRepository } from './manutencao.repository.js';

/**
 * Rotinas de manutenção. As regras de vaga e de acesso não dependem delas (usam datas), então o
 * atraso ou a falha de uma execução não libera nem bloqueia ninguém indevidamente.
 */
@Injectable()
export class ManutencaoService {
  private readonly log = new Logger(ManutencaoService.name);

  constructor(private readonly repositorio: ManutencaoRepository) {}

  /** Todo dia às 00:05 (FR-018, FR-019, FR-023). */
  @Cron('5 0 * * *', { name: 'liberarOcupacoesVencidas' })
  async liberarOcupacoesVencidas(hoje: string = hojeIso()) {
    const r = await this.repositorio.liberarOcupacoesVencidas(hoje);
    this.log.log(`ocupações liberadas: ${r.ocupacoes}; indicações sem vaga: ${r.indicacoes}`);
    return r;
  }

  /** De hora em hora (FR-020). */
  @Cron('0 * * * *', { name: 'limparCodigosExpirados' })
  async limparCodigosExpirados(agora: Date = new Date()) {
    const apagados = await this.repositorio.apagarCodigosExpirados(agora);
    this.log.log(`códigos expirados apagados: ${apagados}`);
    return apagados;
  }
}
