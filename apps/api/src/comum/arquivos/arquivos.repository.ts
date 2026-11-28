import { Injectable } from '@nestjs/common';
import type { ClassificacaoArquivo } from '../../gerado/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

export type { ClassificacaoArquivo };

export interface ArquivoGravar {
  id: string;
  caminho: string;
  tipoMime: string;
  tamanho: number;
  sha256: string;
  classificacao: ClassificacaoArquivo;
  eliminaApos: Date | null;
  criadoPor: string | null;
}

/** Único ponto de acesso ao banco para os metadados dos arquivos. */
@Injectable()
export class ArquivosRepository {
  constructor(private readonly prisma: PrismaService) {}

  async criar(dados: ArquivoGravar): Promise<void> {
    await this.prisma.arquivo.create({ data: dados });
  }

  porId(id: string) {
    return this.prisma.arquivo.findUnique({ where: { id } });
  }

  async excluir(id: string): Promise<void> {
    await this.prisma.arquivo.delete({ where: { id } });
  }
}
