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
  pagina: number;
  tamanho: number;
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
    const where = {
      ...(f.perfil ? { perfil: f.perfil } : {}),
      ...(f.termos.length ? { AND: f.termos.map((t) => ({ textoBusca: { contains: t } })) } : {}),
    };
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

  criarTermo(dados: TermoGravar, servidorId: string, tx: Tx) {
    return tx.termoResponsavel.create({
      data: { id: novoId(), ...dados, registradoPor: servidorId },
    });
  }
}
