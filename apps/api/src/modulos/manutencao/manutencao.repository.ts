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

  /** Apaga códigos de confirmação cuja validade já passou. */
  async apagarCodigosExpirados(agora: Date): Promise<number> {
    const r = await this.prisma.codigoConfirmacao.deleteMany({
      where: { expiraEm: { lt: agora } },
    });
    return r.count;
  }
}
