import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ArquivosService } from '../../src/comum/arquivos/arquivos.service.js';
import { iniciarAmbiente, type Ambiente } from '../suporte/ambiente.js';

const PNG = Buffer.concat([
  Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex'),
  Buffer.alloc(64, 1),
]);

describe('armazenamento de arquivos', () => {
  let amb: Ambiente;
  let dir: string;
  let arquivos: ArquivosService;
  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), 'cowork-arq-'));
    process.env.ARQUIVOS_DIR = dir;
    amb = await iniciarAmbiente();
    arquivos = amb.app.get(ArquivosService);
  });
  afterAll(async () => {
    await amb.fechar();
    await rm(dir, { recursive: true, force: true });
    delete process.env.ARQUIVOS_DIR;
  });

  it('grava o arquivo com nome aleatório, registra metadados e devolve o mesmo conteúdo', async () => {
    const meta = await arquivos.salvarImagem(PNG, { classificacao: 'FOTO', criadoPor: null });
    expect(meta.tipoMime).toBe('image/png');
    expect(meta.tamanho).toBe(PNG.length);
    expect(meta.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(meta.caminho).not.toContain('..');
    expect((await stat(join(dir, meta.caminho))).size).toBe(PNG.length);
    expect(await arquivos.ler(meta.id)).toEqual(PNG);
    const linha = await amb.prisma.arquivo.findUniqueOrThrow({ where: { id: meta.id } });
    expect(linha.classificacao).toBe('FOTO');
  });

  it('não grava nada quando o conteúdo é recusado', async () => {
    const antes = await amb.prisma.arquivo.count();
    await expect(
      arquivos.salvarImagem(Buffer.from('não sou imagem'), {
        classificacao: 'FOTO',
        criadoPor: null,
      }),
    ).rejects.toMatchObject({ codigo: 'ARQUIVO_TIPO_INVALIDO' });
    expect(await amb.prisma.arquivo.count()).toBe(antes);
  });

  it('remover apaga o arquivo do disco e o registro', async () => {
    const meta = await arquivos.salvarImagem(PNG, { classificacao: 'FOTO', criadoPor: null });
    await arquivos.remover(meta.id);
    await expect(readFile(join(dir, meta.caminho))).rejects.toThrow();
    expect(await amb.prisma.arquivo.findUnique({ where: { id: meta.id } })).toBeNull();
  });
});
