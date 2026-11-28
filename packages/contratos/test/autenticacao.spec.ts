import { describe, expect, it } from 'vitest';
import { trocaSenhaSchema, usuarioSchema } from '../src/autenticacao.js';

describe('usuário', () => {
  it('aceita letras, números, ponto e sublinhado', () => {
    expect(usuarioSchema.parse('  Ana.Souza_2 ')).toBe('Ana.Souza_2');
  });
  it('recusa hífen, espaço, acento e tamanho fora do limite', () => {
    for (const ruim of ['ana-souza', 'ana souza', 'joão', 'ab', 'a'.repeat(61)]) {
      expect(usuarioSchema.safeParse(ruim).success, ruim).toBe(false);
    }
  });
});

describe('troca de senha', () => {
  it('exige 12 caracteres ou mais na nova senha', () => {
    expect(trocaSenhaSchema.safeParse({ senhaAtual: 'x', novaSenha: 'curta' }).success).toBe(false);
    expect(
      trocaSenhaSchema.safeParse({ senhaAtual: 'x', novaSenha: 'uma-senha-longa-1' }).success,
    ).toBe(true);
  });
});
