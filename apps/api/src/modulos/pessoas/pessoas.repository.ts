import type { PerfilPessoaValor } from '@coworking/contratos';
import { Injectable } from '@nestjs/common';
import type { Tx } from '../../comum/auditoria/auditoria.service.js';
import { novoId } from '../../comum/ids.js';
import { PrismaService } from '../../comum/prisma/prisma.service.js';
import { paraData } from '../../comum/validacao.js';

export type SituacaoCadastroValor =
  'COMPLETO' | 'AGUARDANDO_TERMO_RESPONSAVEL' | 'RECUSADO' | 'ANONIMIZADO';

/** Dados da pessoa como o service os entrega ao repository (campos sigilosos já cifrados). */
export interface PessoaGravar {
  nomeCompleto: string;
  nomeSocial: string | null;
  cpfCifrado: Uint8Array<ArrayBuffer>;
  cpfHmac: string;
  cpfMeio: string;
  nascimentoCifrado: Uint8Array<ArrayBuffer>;
  /** AAAA-MM-DD em que completa 18 anos. */
  eMenorAte: string;
  email: string;
  telefoneCifrado: Uint8Array<ArrayBuffer>;
  perfil: PerfilPessoaValor;
  projetoNome: string | null;
  projetoDescricao: string | null;
  fotoId: string | null;
  textoBusca: string;
  situacaoCadastro: SituacaoCadastroValor;
}

export interface TermoGravar {
  pessoaId: string;
  responsavelNome: string;
  responsavelCpfHmac: string;
  responsavelCpfCifrado: Uint8Array<ArrayBuffer>;
  parentesco: string;
  arquivoId: string | null;
}

export interface FiltroPessoas {
  termos: string[];
  perfil?: PerfilPessoaValor;
  /** Pessoas com indicação em autorização deste edital ou desta modalidade. */
  editalId?: string;
  modalidadeId?: string;
  pagina: number;
  tamanho: number;
}

function filtroWhere(f: Omit<FiltroPessoas, 'pagina' | 'tamanho'>) {
  const autorizacao = {
    ...(f.editalId ? { editalId: f.editalId } : {}),
    ...(f.modalidadeId ? { modalidadeId: f.modalidadeId } : {}),
  };
  return {
    ...(f.perfil ? { perfil: f.perfil } : {}),
    ...(f.termos.length ? { AND: f.termos.map((t) => ({ textoBusca: { contains: t } })) } : {}),
    ...(Object.keys(autorizacao).length ? { indicacoes: { some: { autorizacao } } } : {}),
  };
}

const COM_VINCULOS_E_TERMO = {
  termo: true,
  vinculos: {
    orderBy: { inicio: 'desc' as const },
    include: { organizacao: { select: { id: true, razaoSocial: true } } },
  },
};

/** Único ponto de acesso ao banco para pessoas e termos de responsável. */
@Injectable()
export class PessoasRepository {
  constructor(private readonly prisma: PrismaService) {}

  private cliente(tx?: Tx) {
    return tx ?? this.prisma;
  }

  criar(dados: PessoaGravar, servidorId: string, tx: Tx) {
    const { eMenorAte, ...resto } = dados;
    return tx.pessoa.create({
      data: {
        id: novoId(),
        ...resto,
        eMenorAte: paraData(eMenorAte),
        criadoPor: servidorId,
        atualizadoPor: servidorId,
      },
      include: COM_VINCULOS_E_TERMO,
    });
  }

  atualizar(id: string, dados: Partial<PessoaGravar>, servidorId: string, tx: Tx) {
    const { eMenorAte, ...resto } = dados;
    return tx.pessoa.update({
      where: { id },
      data: {
        ...resto,
        ...(eMenorAte ? { eMenorAte: paraData(eMenorAte) } : {}),
        atualizadoPor: servidorId,
      },
      include: COM_VINCULOS_E_TERMO,
    });
  }

  definirSituacaoCadastro(id: string, situacao: SituacaoCadastroValor, tx: Tx) {
    return tx.pessoa.update({
      where: { id },
      data: { situacaoCadastro: situacao },
      include: COM_VINCULOS_E_TERMO,
    });
  }

  porId(id: string, tx?: Tx) {
    return this.cliente(tx).pessoa.findUnique({ where: { id }, include: COM_VINCULOS_E_TERMO });
  }

  porCpfHmac(hmac: string, tx?: Tx) {
    return this.cliente(tx).pessoa.findUnique({
      where: { cpfHmac: hmac },
      include: COM_VINCULOS_E_TERMO,
    });
  }

  porEmail(email: string, tx?: Tx) {
    return this.cliente(tx).pessoa.findUnique({
      where: { email },
      include: COM_VINCULOS_E_TERMO,
    });
  }

  async listar(f: FiltroPessoas) {
    const where = filtroWhere(f);
    const [itens, total] = await Promise.all([
      this.prisma.pessoa.findMany({
        where,
        orderBy: [{ nomeCompleto: 'asc' }, { id: 'asc' }],
        skip: (f.pagina - 1) * f.tamanho,
        take: f.tamanho,
        include: COM_VINCULOS_E_TERMO,
      }),
      this.prisma.pessoa.count({ where }),
    ]);
    return { itens, total };
  }

  /** Ids de todas as pessoas do filtro, na ordem da lista (para filtrar por situação em memória). */
  async idsFiltrados(f: Omit<FiltroPessoas, 'pagina' | 'tamanho'>): Promise<string[]> {
    const linhas = await this.prisma.pessoa.findMany({
      where: filtroWhere(f),
      orderBy: [{ nomeCompleto: 'asc' }, { id: 'asc' }],
      select: { id: true },
    });
    return linhas.map((l) => l.id);
  }

  /** Pessoas pelos ids, na ordem pedida. */
  async porIds(ids: string[]) {
    if (ids.length === 0) return [];
    const itens = await this.prisma.pessoa.findMany({
      where: { id: { in: ids } },
      include: COM_VINCULOS_E_TERMO,
    });
    const porId = new Map(itens.map((p) => [p.id, p]));
    return ids.flatMap((id) => porId.get(id) ?? []);
  }

  criarTermo(dados: TermoGravar, servidorId: string, tx: Tx) {
    return tx.termoResponsavel.create({
      data: { id: novoId(), ...dados, registradoPor: servidorId },
    });
  }
}
