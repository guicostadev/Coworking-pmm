import { Injectable } from '@nestjs/common';
import type { Tx } from '../../comum/auditoria/auditoria.service.js';
import { PrismaService } from '../../comum/prisma/prisma.service.js';
import { paraData } from '../../comum/validacao.js';
import type { TipoRetencao } from '../../gerado/prisma/client.js';

type SituacaoAlvo = 'RECUSADO' | 'AGUARDANDO_TERMO_RESPONSAVEL';

/** Autorização ainda em vigor em `hoje` (não terminou nem foi encerrada). */
const vigente = (hoje: Date) => ({
  fim: { gte: hoje },
  OR: [{ encerradaEm: null }, { encerradaEm: { gt: hoje } }],
});

/** Pessoa sem nenhuma autorização vigente, como titular ou como indicada. */
const semVinculoVigente = (hoje: Date) => ({
  NOT: {
    OR: [
      { autorizacoesTitular: { some: vigente(hoje) } },
      { indicacoes: { some: { autorizacao: vigente(hoje) } } },
    ],
  },
});

/** Único ponto de acesso ao banco para regras e rotina de retenção (FR-042). */
@Injectable()
export class RetencaoRepository {
  constructor(private readonly prisma: PrismaService) {}

  regras() {
    return this.prisma.regraRetencao.findMany({ orderBy: { tipo: 'asc' } });
  }

  regra(tipo: TipoRetencao, tx?: Tx) {
    return (tx ?? this.prisma).regraRetencao.findUnique({ where: { tipo } });
  }

  atualizarRegra(
    tx: Tx,
    tipo: TipoRetencao,
    dados: { prazoDias: number; referencia: string },
    atorId: string,
  ) {
    return tx.regraRetencao.upsert({
      where: { tipo },
      create: { tipo, ...dados, atualizadoPor: atorId },
      update: { ...dados, atualizadoPor: atorId },
    });
  }

  /** Cadastros na situação indicada cuja data de referência passou do limite e sem vínculo vigente. */
  async pessoasVencidas(
    situacao: SituacaoAlvo,
    referencia: 'atualizadoEm' | 'criadoEm',
    limite: Date,
    hoje: string,
  ) {
    return this.prisma.pessoa.findMany({
      where: {
        situacaoCadastro: situacao,
        [referencia]: { lt: limite },
        ...semVinculoVigente(paraData(hoje)),
      },
      select: { id: true, fotoId: true },
      orderBy: { criadoEm: 'asc' },
    });
  }

  /** Apaga os dados pessoais da linha e a marca como anonimizada; a linha fica para as FKs e a auditoria. */
  async anonimizar(tx: Tx, id: string, fotoId: string | null, hoje: string): Promise<void> {
    await tx.pessoa.update({
      where: { id },
      data: {
        nomeCompleto: 'Cadastro anonimizado',
        nomeSocial: null,
        cpfCifrado: new Uint8Array(0),
        cpfHmac: `anon-${id}`,
        cpfMeio: '',
        nascimentoCifrado: new Uint8Array(0),
        eMenorAte: paraData('1970-01-01'),
        email: `anonimizado-${id}@anonimizado.invalid`,
        telefoneCifrado: new Uint8Array(0),
        projetoNome: null,
        projetoDescricao: null,
        fotoId: null,
        textoBusca: '',
        situacaoCadastro: 'ANONIMIZADO',
        anonimizadoEm: new Date(),
        atualizadoPor: null,
      },
    });
    // Se o apagamento do arquivo falhar depois, a varredura de amanhã termina o serviço.
    if (fotoId)
      await tx.arquivo.update({ where: { id: fotoId }, data: { eliminaApos: paraData(hoje) } });
  }

  /** Termos de pessoas sem vínculo vigente, com o fim dos vínculos para calcular o prazo. */
  termosSemVinculoVigente(hoje: string) {
    return this.prisma.termoResponsavel.findMany({
      where: { pessoa: semVinculoVigente(paraData(hoje)) },
      select: {
        id: true,
        pessoaId: true,
        arquivoId: true,
        registradoEm: true,
        pessoa: {
          select: {
            autorizacoesTitular: { select: { fim: true, encerradaEm: true } },
            indicacoes: {
              select: { autorizacao: { select: { fim: true, encerradaEm: true } } },
            },
          },
        },
      },
    });
  }

  async excluirTermo(tx: Tx, id: string, arquivoId: string | null, hoje: string): Promise<void> {
    await tx.termoResponsavel.delete({ where: { id } });
    if (arquivoId) {
      await tx.arquivo.update({ where: { id: arquivoId }, data: { eliminaApos: paraData(hoje) } });
    }
  }

  /** Arquivos com data de eliminação vencida e fotos que nenhuma pessoa usa mais. */
  async arquivosParaApagar(hoje: string, limiteFoto: Date | null): Promise<string[]> {
    const vencidos = await this.prisma.arquivo.findMany({
      where: { eliminaApos: { lte: paraData(hoje) } },
      select: { id: true },
    });
    const soltas = limiteFoto
      ? await this.prisma.arquivo.findMany({
          where: {
            classificacao: 'FOTO',
            criadoEm: { lt: limiteFoto },
            fotosDePessoas: { none: {} },
          },
          select: { id: true },
        })
      : [];
    return [...new Set([...vencidos, ...soltas].map((a) => a.id))];
  }
}
