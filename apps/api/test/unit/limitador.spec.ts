import { describe, expect, it } from 'vitest';
import { LimitadorDeJanela } from '../../src/comum/seguranca/limitador.js';

describe('limitador de requisições por janela', () => {
  it('permite até o máximo e recusa o excedente, informando quando liberar', () => {
    const agora = 1_000;
    const l = new LimitadorDeJanela({ max: 3, janelaMs: 60_000, relogio: () => agora });
    expect(l.tentar('1.1.1.1').permitido).toBe(true);
    expect(l.tentar('1.1.1.1').permitido).toBe(true);
    expect(l.tentar('1.1.1.1').permitido).toBe(true);
    const negado = l.tentar('1.1.1.1');
    expect(negado.permitido).toBe(false);
    expect(negado.segundos).toBe(60);
  });

  it('chaves diferentes não se afetam e a janela reinicia depois do prazo', () => {
    let agora = 0;
    const l = new LimitadorDeJanela({ max: 1, janelaMs: 1_000, relogio: () => agora });
    expect(l.tentar('a').permitido).toBe(true);
    expect(l.tentar('a').permitido).toBe(false);
    expect(l.tentar('b').permitido).toBe(true);
    agora = 1_001;
    expect(l.tentar('a').permitido).toBe(true);
  });

  it('descarta chaves vencidas para não crescer sem limite', () => {
    let agora = 0;
    const l = new LimitadorDeJanela({ max: 1, janelaMs: 10, relogio: () => agora });
    for (let i = 0; i < 50; i++) l.tentar(`ip-${i}`);
    agora = 100;
    l.tentar('novo');
    expect(l.tamanho()).toBe(1);
  });
});
