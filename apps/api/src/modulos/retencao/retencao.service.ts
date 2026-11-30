import type { RegraRetencaoEntrada, TipoRetencao } from '@coworking/contratos';
import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { ArquivosService } from '../../comum/arquivos/arquivos.service.js';
import { AuditoriaService } from '../../comum/auditoria/auditoria.service.js';
import { hojeIso } from '../../comum/config/ambiente.js';
import { deData, paraData } from '../../comum/validacao.js';
import { somarDias } from '../autorizacoes/situacao.js';
import { RetencaoRepository } from './retencao.repository.js';

export interface RegraRetencaoView {
  tipo: string;
  prazoDias: number;
  referencia: string;
  atualizadoEm: string;
}

export interface ResumoRetencao {
  pessoas: number;
  termos: number;
  arquivos: number;
}

type FimDeVinculo = { fim: Date; encerradaEm: Date | null };
/** Quando a autorização realmente terminou: o fim previsto ou a desistência, o que vier antes. */
const fimEfetivo = (a: FimDeVinculo): string => {
  const fim = deData(a.fim);
  const enc = a.encerradaEm ? deData(a.encerradaEm) : null;
  return enc && enc < fim ? enc : fim;
};

/**
 * Retenção de dados pessoais (FR-042). O que a rotina faz:
 * - anonimiza cadastros recusados (90 dias) e de menor sem termo (30 dias), com a foto;
 * - elimina o termo do responsável 5 anos depois do fim do último vínculo;
 * - apaga arquivos com data de eliminação vencida e fotos soltas;
 * - NÃO elimina `registro_auditoria` (adiado em 2026-11-28) nem toca em quem tem autorização vigente.
 * Cada eliminação é registrada no log (`retencao.eliminar`), sem dado pessoal.
 */
@Injectable()
export class RetencaoService {
  private readonly log = new Logger(RetencaoService.name);

  constructor(
    private readonly repositorio: RetencaoRepository,
    private readonly auditoria: AuditoriaService,
    private readonly arquivos: ArquivosService,
  ) {}

  async listarRegras(): Promise<RegraRetencaoView[]> {
    return (await this.repositorio.regras()).map((r) => ({
      tipo: r.tipo,
      prazoDias: r.prazoDias,
      referencia: r.referencia,
      atualizadoEm: r.atualizadoEm.toISOString(),
    }));
  }

  async atualizarRegra(
    tipo: TipoRetencao,
    dados: RegraRetencaoEntrada,
    atorId: string,
  ): Promise<RegraRetencaoView> {
    return this.auditoria.emTransacao(async (tx, auditar) => {
      const antes = await this.repositorio.regra(tipo, tx);
      const r = await this.repositorio.atualizarRegra(tx, tipo, dados, atorId);
      await auditar({
        servidorId: atorId,
        acao: 'retencao.regra_alterar',
        entidade: 'regra_retencao',
        entidadeId: tipo,
        antes: antes ? { prazoDias: antes.prazoDias, referencia: antes.referencia } : undefined,
        depois: { prazoDias: r.prazoDias, referencia: r.referencia },
      });
      return {
        tipo: r.tipo,
        prazoDias: r.prazoDias,
        referencia: r.referencia,
        atualizadoEm: r.atualizadoEm.toISOString(),
      };
    });
  }

  /** Todo dia às 02:00 (FR-042); só roda com `RETENCAO_ATIVA=1`. */
  @Cron('0 2 * * *', { name: 'aplicarRetencao', timeZone: 'America/Sao_Paulo' })
  async rotinaDiaria(): Promise<void> {
    // Fora do MVP: desligada até a validação do encarregado (DPO). Ligue com RETENCAO_ATIVA=1.
    if (process.env.RETENCAO_ATIVA !== '1') return;
    const r = await this.aplicar();
    this.log.log(
      `retenção: ${r.pessoas} cadastro(s) anonimizado(s), ${r.termos} termo(s), ${r.arquivos} arquivo(s)`,
    );
  }

  async aplicar(hoje: string = hojeIso()): Promise<ResumoRetencao> {
    const prazos = new Map((await this.repositorio.regras()).map((r) => [r.tipo, r.prazoDias]));
    const limite = (tipo: TipoRetencao): Date | null => {
      const dias = prazos.get(tipo);
      return dias === undefined ? null : paraData(somarDias(hoje, -dias));
    };
    const resumo: ResumoRetencao = { pessoas: 0, termos: 0, arquivos: 0 };
    const paraApagar: string[] = [];

    // 1. Cadastros recusados / de menor sem termo.
    const fases = [
      ['CADASTRO_RECUSADO_OU_INCOMPLETO', 'RECUSADO', 'atualizadoEm'],
      ['MENOR_AGUARDANDO_TERMO', 'AGUARDANDO_TERMO_RESPONSAVEL', 'criadoEm'],
    ] as const;
    for (const [tipo, situacao, referencia] of fases) {
      const corte = limite(tipo);
      if (!corte) continue;
      for (const p of await this.repositorio.pessoasVencidas(situacao, referencia, corte, hoje)) {
        await this.auditoria.emTransacao(async (tx, auditar) => {
          await this.repositorio.anonimizar(tx, p.id, p.fotoId, hoje);
          await auditar({
            servidorId: null,
            ator: 'SISTEMA',
            acao: 'retencao.eliminar',
            entidade: 'pessoa',
            entidadeId: p.id,
            depois: { tipo, resultado: 'anonimizado', foto: p.fotoId !== null },
          });
        });
        resumo.pessoas++;
        if (p.fotoId) paraApagar.push(p.fotoId);
      }
    }

    // 2. Termo do responsável: fim do último vínculo + prazo.
    const prazoTermo = prazos.get('TERMO_RESPONSAVEL');
    if (prazoTermo !== undefined) {
      for (const t of await this.repositorio.termosSemVinculoVigente(hoje)) {
        const fins = [
          ...t.pessoa.autorizacoesTitular.map(fimEfetivo),
          ...t.pessoa.indicacoes.map((i) => fimEfetivo(i.autorizacao)),
        ];
        const referencia = fins.length ? fins.sort().at(-1)! : deData(t.registradoEm);
        if (somarDias(referencia, prazoTermo) >= hoje) continue;
        await this.auditoria.emTransacao(async (tx, auditar) => {
          await this.repositorio.excluirTermo(tx, t.id, t.arquivoId, hoje);
          await auditar({
            servidorId: null,
            ator: 'SISTEMA',
            acao: 'retencao.eliminar',
            entidade: 'termo_responsavel',
            entidadeId: t.pessoaId,
            depois: { tipo: 'TERMO_RESPONSAVEL', resultado: 'eliminado' },
          });
        });
        resumo.termos++;
        if (t.arquivoId) paraApagar.push(t.arquivoId);
      }
    }

    // 3. Arquivos: os que acabamos de liberar, os vencidos e as fotos soltas.
    const varredura = await this.repositorio.arquivosParaApagar(hoje, limite('FOTO_ROSTO'));
    for (const id of new Set([...paraApagar, ...varredura])) {
      try {
        await this.arquivos.remover(id);
        resumo.arquivos++;
      } catch (e) {
        // Fica com `elimina_apos` vencido: a próxima execução tenta de novo.
        this.log.error(`não foi possível apagar o arquivo ${id}: ${(e as Error).message}`);
      }
    }
    return resumo;
  }
}
