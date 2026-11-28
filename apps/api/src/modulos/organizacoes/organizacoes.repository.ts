import type { NovaOrganizacao } from '@coworking/contratos';
import { Injectable } from '@nestjs/common';
import type { Tx } from '../../comum/auditoria/auditoria.service.js';
import { novoId } from '../../comum/ids.js';
import { PrismaService } from '../../comum/prisma/prisma.service.js';
import { paraData } from '../../comum/validacao.js';

export interface OrganizacaoGravar extends Omit<NovaOrganizacao, 'cnpj'> {
  textoBusca: string;
}

const COM_VINCULOS = {
  vinculos: {
    orderBy: [{ inicio: 'desc' as const }, { id: 'asc' as const }],
    include: {
      pessoa: { select: { id: true, nomeCompleto: true, nomeSocial: true } },
    },
  },
};

/** Único ponto de acesso ao banco para organizações e vínculos com pessoas. */
@Injectable()
export class OrganizacoesRepository {
  constructor(private readonly prisma: PrismaService) {}

  private cliente(tx?: Tx) {
    return tx ?? this.prisma;
  }

  porId(id: string, tx?: Tx) {
    return this.cliente(tx).organizacao.findUnique({ where: { id }, include: COM_VINCULOS });
  }

  porCnpj(cnpj: string, tx?: Tx) {
    return this.cliente(tx).organizacao.findUnique({ where: { cnpj }, include: COM_VINCULOS });
  }

  criar(cnpj: string, dados: OrganizacaoGravar, servidorId: string, tx: Tx) {
    return tx.organizacao.create({
      data: {
        id: novoId(),
        cnpj,
        tipo: dados.tipo,
        razaoSocial: dados.razaoSocial,
        nomeFantasia: dados.nomeFantasia ?? null,
        email: dados.email ?? null,
        telefone: dados.telefone ?? null,
        projetoNome: dados.projetoNome ?? null,
        projetoDescricao: dados.projetoDescricao ?? null,
        textoBusca: dados.textoBusca,
        criadoPor: servidorId,
        atualizadoPor: servidorId,
      },
      include: COM_VINCULOS,
    });
  }

  atualizar(id: string, dados: Partial<OrganizacaoGravar>, servidorId: string, tx: Tx) {
    return tx.organizacao.update({
      where: { id },
      data: { ...dados, atualizadoPor: servidorId },
      include: COM_VINCULOS,
    });
  }

  async listar(filtro: { termos: string[]; pagina: number; tamanho: number }) {
    const where = filtro.termos.length
      ? { AND: filtro.termos.map((t) => ({ textoBusca: { contains: t } })) }
      : {};
    const [itens, total] = await Promise.all([
      this.prisma.organizacao.findMany({
        where,
        orderBy: [{ razaoSocial: 'asc' }, { id: 'asc' }],
        skip: (filtro.pagina - 1) * filtro.tamanho,
        take: filtro.tamanho,
        include: COM_VINCULOS,
      }),
      this.prisma.organizacao.count({ where }),
    ]);
    return { itens, total };
  }

  // ── Vínculos ──
  vinculoAtivo(organizacaoId: string, pessoaId: string, tx: Tx) {
    return tx.vinculoOrganizacao.findFirst({ where: { organizacaoId, pessoaId, fim: null } });
  }

  /** Vínculo em vigor na data (início já passou e ainda não foi encerrado). */
  vinculoVigente(organizacaoId: string, pessoaId: string, data: string, tx?: Tx) {
    const d = paraData(data);
    return this.cliente(tx).vinculoOrganizacao.findFirst({
      where: {
        organizacaoId,
        pessoaId,
        inicio: { lte: d },
        OR: [{ fim: null }, { fim: { gte: d } }],
      },
    });
  }

  vinculoDaOrganizacao(id: string, organizacaoId: string, tx: Tx) {
    return tx.vinculoOrganizacao.findFirst({ where: { id, organizacaoId } });
  }

  criarVinculo(
    dados: {
      organizacaoId: string;
      pessoaId: string;
      papel: 'RESPONSAVEL' | 'INTEGRANTE';
      inicio: string;
    },
    servidorId: string,
    tx: Tx,
  ) {
    return tx.vinculoOrganizacao.create({
      data: {
        id: novoId(),
        ...dados,
        inicio: paraData(dados.inicio),
        criadoPor: servidorId,
        atualizadoPor: servidorId,
      },
    });
  }

  encerrarVinculo(id: string, fim: string, servidorId: string, tx: Tx) {
    return tx.vinculoOrganizacao.update({
      where: { id },
      data: { fim: paraData(fim), atualizadoPor: servidorId },
    });
  }
}
