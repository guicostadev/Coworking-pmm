import { Injectable } from '@nestjs/common';
import { paraData } from '../../comum/validacao.js';
import { PrismaService } from '../../comum/prisma/prisma.service.js';

/** Único ponto de acesso ao banco para as rotinas agendadas do worker. */
@Injectable()
export class ManutencaoRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Libera, numa transação, as indicações que já não contam: autorização terminada, encerrada ou
   * indicação retirada até `hoje`. Remove a linha de `ocupacao_vigente` dessas indicações (linhas
   * transferidas na renovação apontam para outra indicação e ficam) e zera `ocupa_vaga`.
   */
  async liberarOcupacoesVencidas(hoje: string): Promise<{ ocupacoes: number; indicacoes: number }> {
    const h = paraData(hoje);
    const vencida = {
      OR: [
        { autorizacao: { fim: { lt: h } } },
        { autorizacao: { encerradaEm: { lte: h } } },
        { retiradaEm: { lte: h } },
      ],
    };
    return this.prisma.$transaction(async (tx) => {
      const ocupacoes = await tx.ocupacaoVigente.deleteMany({ where: { indicacao: vencida } });
      const indicacoes = await tx.indicacao.updateMany({
        where: { ocupaVaga: true, ...vencida },
        data: { ocupaVaga: false },
      });
      return { ocupacoes: ocupacoes.count, indicacoes: indicacoes.count };
    });
  }

  /**
   * Aplica nas vagas e ocupações os efeitos de decisões que já entraram em vigor: descredenciamento
   * sem recurso provido e revogação por interesse público. O acesso e a contagem de vagas já leem
   * as datas das decisões; isto só arruma as linhas (`ocupa_vaga`, `ocupacao_vigente`).
   */
  async aplicarEfeitosDeDecisoes(hoje: string): Promise<{ liberadas: number }> {
    const h = paraData(hoje);
    return this.prisma.$transaction(async (tx) => {
      const indicacoes = await tx.indicacao.findMany({
        where: {
          OR: [{ ocupaVaga: true }, { ocupacao: { isNot: null } }],
          AND: [
            {
              OR: [
                {
                  decisoes: {
                    some: {
                      tipo: 'DESCREDENCIAMENTO',
                      efeitoInicio: { lte: h },
                      recursos: { none: { recursoResultado: 'PROVIDO' } },
                    },
                  },
                },
                {
                  autorizacao: {
                    decisoes: { some: { tipo: 'REVOGACAO', efeitoInicio: { lte: h } } },
                  },
                },
              ],
            },
          ],
        },
        select: { id: true },
      });
      const ids = indicacoes.map((i) => i.id);
      if (ids.length === 0) return { liberadas: 0 };
      await tx.ocupacaoVigente.deleteMany({ where: { indicacaoId: { in: ids } } });
      await tx.indicacao.updateMany({ where: { id: { in: ids } }, data: { ocupaVaga: false } });
      return { liberadas: ids.length };
    });
  }

  /** Apaga códigos de confirmação cuja validade já passou. */
  async apagarCodigosExpirados(agora: Date): Promise<number> {
    const r = await this.prisma.codigoConfirmacao.deleteMany({
      where: { expiraEm: { lt: agora } },
    });
    return r.count;
  }

  /**
   * Aplica em `autorizacao.modalidade_id` a última revisão de modalidade que já entrou em efeito
   * (a contagem de vagas lê essa coluna; o acesso lê as revisões e não depende deste job).
   * Devolve quantas autorizações mudaram.
   */
  async aplicarRevisoesVigentes(hoje: string): Promise<number> {
    const h = paraData(hoje);
    const revisoes = await this.prisma.revisaoModalidade.findMany({
      where: { efeitoEm: { lte: h }, autorizacao: { fim: { gte: h } } },
      orderBy: [{ autorizacaoId: 'asc' }, { efeitoEm: 'asc' }, { criadoEm: 'asc' }],
      select: { autorizacaoId: true, modalidadeNovaId: true },
    });
    const ultima = new Map<string, string>();
    for (const r of revisoes) ultima.set(r.autorizacaoId, r.modalidadeNovaId);
    let mudaram = 0;
    for (const [id, modalidadeId] of ultima) {
      const r = await this.prisma.autorizacao.updateMany({
        where: { id, NOT: { modalidadeId } },
        data: { modalidadeId },
      });
      mudaram += r.count;
    }
    return mudaram;
  }

  /** Autorizações em andamento que terminam numa das datas, sem renovação nem encerramento. */
  autorizacoesQueTerminamEm(datas: string[]) {
    return this.prisma.autorizacao.findMany({
      where: {
        fim: { in: datas.map(paraData) },
        encerradaEm: null,
        renovacoes: { none: {} },
      },
      orderBy: [{ fim: 'asc' }, { id: 'asc' }],
      include: {
        titularPessoa: { select: { nomeCompleto: true, nomeSocial: true } },
        titularOrganizacao: { select: { razaoSocial: true, nomeFantasia: true } },
        edital: { select: { numero: true, ano: true } },
        modalidade: { select: { nome: true } },
        acao: { select: { nome: true } },
      },
    });
  }

  /** E-mail dos servidores ativos que podem aprovar mudanças em autorizações (o Autorizador). */
  async emailsDeQuemAprovaMudancas(): Promise<string[]> {
    const servidores = await this.prisma.servidor.findMany({
      where: {
        ativo: true,
        perfis: {
          some: { perfil: { permissoes: { some: { permissao: 'aprovar_mudanca_autorizacao' } } } },
        },
      },
      select: { email: true },
      orderBy: { email: 'asc' },
    });
    return servidores.map((x) => x.email);
  }
}
