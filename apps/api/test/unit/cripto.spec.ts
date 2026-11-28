import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  carregarChaves,
  cifrar,
  decifrar,
  hmacIndice,
  mascararCpf,
  meioDoCpf,
} from '../../src/comum/cripto/cripto.js';

const chaves = () => ({ cifra: randomBytes(32), hmac: randomBytes(32) });

describe('cifra de campo (AES-256-GCM)', () => {
  it('cifra e decifra', () => {
    const k = chaves();
    const c = cifrar('52998224725', k.cifra);
    expect(c.toString('utf8')).not.toContain('52998224725');
    expect(decifrar(c, k.cifra)).toBe('52998224725');
  });
  it('cifrar duas vezes o mesmo valor gera bytes diferentes (IV aleatório)', () => {
    const k = chaves();
    expect(cifrar('x', k.cifra).equals(cifrar('x', k.cifra))).toBe(false);
  });
  it('detecta adulteração e chave errada', () => {
    const k = chaves();
    const c = cifrar('segredo', k.cifra);
    c[c.length - 1] = (c[c.length - 1] ?? 0) ^ 1;
    expect(() => decifrar(c, k.cifra)).toThrow();
    expect(() => decifrar(cifrar('segredo', k.cifra), randomBytes(32))).toThrow();
  });
  it('recusa chave de tamanho errado', () => {
    expect(() => cifrar('x', randomBytes(16))).toThrow();
  });
});

describe('índice cego (HMAC-SHA-256)', () => {
  it('é estável, em hexadecimal de 64 caracteres, e depende da chave', () => {
    const k = chaves();
    const a = hmacIndice('52998224725', k.hmac);
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(hmacIndice('52998224725', k.hmac)).toBe(a);
    expect(hmacIndice('52998224725', randomBytes(32))).not.toBe(a);
    expect(hmacIndice('52998224726', k.hmac)).not.toBe(a);
  });
});

describe('máscara de CPF', () => {
  it('guarda só os dígitos 4 a 9 e monta ***.456.789-**', () => {
    expect(meioDoCpf('52998224725')).toBe('982247');
    expect(mascararCpf('982247')).toBe('***.982.247-**');
  });
});

describe('carregarChaves', () => {
  it('lê as chaves em base64 do ambiente', () => {
    const env = {
      CHAVE_CIFRA: randomBytes(32).toString('base64'),
      CHAVE_HMAC: randomBytes(32).toString('base64'),
    };
    const k = carregarChaves(env);
    expect(k.cifra).toHaveLength(32);
    expect(k.hmac).toHaveLength(32);
  });
  it('falha com mensagem clara se faltar ou tiver tamanho errado, sem vazar o valor', () => {
    expect(() => carregarChaves({})).toThrow(/CHAVE_CIFRA/);
    expect(() =>
      carregarChaves({ CHAVE_CIFRA: 'c2VncmVkbw==', CHAVE_HMAC: 'c2VncmVkbw==' }),
    ).toThrow(/32 bytes/);
    try {
      carregarChaves({ CHAVE_CIFRA: 'c2VncmVkbw==', CHAVE_HMAC: 'x' });
    } catch (e) {
      expect(String(e)).not.toContain('c2VncmVkbw==');
    }
  });
});
