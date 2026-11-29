import { Injectable } from '@nestjs/common';
import type { ConsultaAuditoria } from '@coworking/contratos';
import { PrismaService } from '../../comum/prisma/prisma.service.js';

/** Leitura do log de auditoria (a tabela só aceita INSERT e SELECT). */
@Injectable()
export class LogAuditoriaRepository {
  constructor(private readonly prisma: PrismaService) {}

  async consultar(c: ConsultaAuditoria) {
    const where = {
      ...(c.servidorId ? { servidorId: c.servidorId } : {}),
      ...(c.acao ? { acao: c.acao } : {}),
      ...(c.entidade ? { entidade: c.entidade } : {}),
      ...(c.entidadeId ? { entidadeId: c.entidadeId } : {}),
      ...(c.de || c.ate
        ? {
            ocorridoEm: {
              ...(c.de ? { gte: new Date(`${c.de}T00:00:00.000Z`) } : {}),
              // `ate` é inclusivo: vai até o fim desse dia.
              ...(c.ate
                ? { lt: new Date(new Date(`${c.ate}T00:00:00.000Z`).getTime() + 86_400_000) }
                : {}),
            },
          }
        : {}),
    };
    const [total, itens] = await Promise.all([
      this.prisma.registroAuditoria.count({ where }),
      this.prisma.registroAuditoria.findMany({
        where,
        orderBy: [{ ocorridoEm: 'desc' }, { id: 'desc' }],
        skip: (c.pagina - 1) * c.tamanho,
        take: c.tamanho,
        include: { servidor: { select: { id: true, name: true } } },
      }),
    ]);
    return { total, itens };
  }
}
