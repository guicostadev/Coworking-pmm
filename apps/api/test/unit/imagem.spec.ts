import { describe, expect, it } from 'vitest';
import { LIMITE_IMAGEM_BYTES, validarImagem } from '../../src/comum/arquivos/validar-imagem.js';

const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
const JPEG = Buffer.from('ffd8ffe000104a46494600010100000100010000', 'hex');

describe('validação de imagem (JPEG/PNG até 5 MB)', () => {
  it('aceita PNG e JPEG pelo conteúdo real do arquivo', async () => {
    expect(await validarImagem(PNG)).toEqual({ tipoMime: 'image/png', extensao: 'png' });
    expect(await validarImagem(JPEG)).toEqual({ tipoMime: 'image/jpeg', extensao: 'jpg' });
  });

  it('recusa conteúdo que só finge ser imagem (extensão não conta)', async () => {
    await expect(validarImagem(Buffer.from('<?php echo 1; ?>'))).rejects.toMatchObject({
      codigo: 'ARQUIVO_TIPO_INVALIDO',
    });
    await expect(validarImagem(Buffer.from('GIF89a......'))).rejects.toMatchObject({
      codigo: 'ARQUIVO_TIPO_INVALIDO',
    });
  });

  it('recusa arquivo acima de 5 MB e arquivo vazio', async () => {
    const grande = Buffer.concat([PNG, Buffer.alloc(LIMITE_IMAGEM_BYTES)]);
    await expect(validarImagem(grande)).rejects.toMatchObject({ codigo: 'ARQUIVO_MUITO_GRANDE' });
    await expect(validarImagem(Buffer.alloc(0))).rejects.toMatchObject({
      codigo: 'ARQUIVO_TIPO_INVALIDO',
    });
  });
});
