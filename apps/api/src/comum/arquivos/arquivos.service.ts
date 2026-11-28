import { createHash } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve, sep } from 'node:path';
import { Injectable } from '@nestjs/common';
import { ErroNegocio } from '../erros/erro-negocio.js';
import { novoId } from '../ids.js';
import { ArquivosRepository, type ClassificacaoArquivo } from './arquivos.repository.js';
import { validarImagem } from './validar-imagem.js';

export interface ArquivoSalvo {
  id: string;
  caminho: string;
  tipoMime: string;
  tamanho: number;
  sha256: string;
}

/**
 * Adaptador de armazenamento em disco. O diretório (`ARQUIVOS_DIR`) deve ser um volume
 * criptografado da infraestrutura (plan.md). Nomes são aleatórios e ficam em subpastas de dois
 * caracteres; o banco guarda só o caminho relativo, o tipo, o tamanho e o hash.
 */
@Injectable()
export class ArquivosService {
  constructor(private readonly repositorio: ArquivosRepository) {}

  private raiz(): string {
    return resolve(process.env.ARQUIVOS_DIR ?? './dados/arquivos');
  }

  /** Resolve o caminho relativo garantindo que ele não escapa da raiz. */
  private absoluto(caminho: string): string {
    const raiz = this.raiz();
    const alvo = resolve(raiz, caminho);
    if (!alvo.startsWith(raiz + sep)) {
      throw new ErroNegocio(400, 'ARQUIVO_CAMINHO_INVALIDO', 'Caminho de arquivo inválido.');
    }
    return alvo;
  }

  async salvarImagem(
    conteudo: Buffer,
    opcoes: { classificacao: ClassificacaoArquivo; criadoPor: string | null; eliminaApos?: Date },
  ): Promise<ArquivoSalvo> {
    const { tipoMime, extensao } = await validarImagem(conteudo);
    const id = novoId();
    const caminho = join(id.slice(-2), `${id}.${extensao}`);
    const destino = this.absoluto(caminho);
    await mkdir(dirname(destino), { recursive: true });
    await writeFile(destino, conteudo, { flag: 'wx', mode: 0o600 });
    const sha256 = createHash('sha256').update(conteudo).digest('hex');
    try {
      await this.repositorio.criar({
        id,
        caminho,
        tipoMime,
        tamanho: conteudo.length,
        sha256,
        classificacao: opcoes.classificacao,
        eliminaApos: opcoes.eliminaApos ?? null,
        criadoPor: opcoes.criadoPor,
      });
    } catch (e) {
      await rm(destino, { force: true }); // sem registro, o arquivo não pode ficar órfão
      throw e;
    }
    return { id, caminho, tipoMime, tamanho: conteudo.length, sha256 };
  }

  async ler(id: string): Promise<Buffer> {
    const linha = await this.repositorio.porId(id);
    if (!linha) throw new ErroNegocio(404, 'NAO_ENCONTRADO', 'Arquivo não encontrado.');
    return readFile(this.absoluto(linha.caminho));
  }

  /** Conteúdo e tipo do arquivo, para servir a imagem ao navegador. */
  async obter(id: string): Promise<{ conteudo: Buffer; tipoMime: string }> {
    const linha = await this.repositorio.porId(id);
    if (!linha) throw new ErroNegocio(404, 'NAO_ENCONTRADO', 'Arquivo não encontrado.');
    return { conteudo: await readFile(this.absoluto(linha.caminho)), tipoMime: linha.tipoMime };
  }

  async remover(id: string): Promise<void> {
    const linha = await this.repositorio.porId(id);
    if (!linha) return;
    await rm(this.absoluto(linha.caminho), { force: true });
    await this.repositorio.excluir(id);
  }
}
