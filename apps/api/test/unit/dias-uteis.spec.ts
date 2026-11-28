import { describe, expect, it } from 'vitest';
import { ehDiaUtil, somarDiasUteis } from '../../src/comum/calendario/dias-uteis.js';

// 27/11/2026 é sexta-feira.
describe('ehDiaUtil', () => {
  it('sábado e domingo não são úteis', () => {
    expect(ehDiaUtil('2026-11-28', new Set())).toBe(false);
    expect(ehDiaUtil('2026-11-29', new Set())).toBe(false);
  });
  it('feriado cadastrado não é útil', () => {
    expect(ehDiaUtil('2026-12-25', new Set(['2026-12-25']))).toBe(false);
    expect(ehDiaUtil('2026-12-25', new Set())).toBe(true);
  });
});

describe('somarDiasUteis (prazo de recurso de 10 dias úteis, art. 24, § 14)', () => {
  it('não conta o dia da intimação: segunda + 1 = terça', () => {
    expect(somarDiasUteis('2026-11-23', 1, new Set())).toBe('2026-11-24');
  });
  it('pula fim de semana: sexta + 1 = segunda', () => {
    expect(somarDiasUteis('2026-11-27', 1, new Set())).toBe('2026-11-30');
  });
  it('10 dias úteis a partir de uma segunda caem na segunda de duas semanas depois', () => {
    expect(somarDiasUteis('2026-11-23', 10, new Set())).toBe('2026-12-07');
  });
  it('pula feriado no meio do prazo', () => {
    expect(somarDiasUteis('2026-11-23', 10, new Set(['2026-11-25']))).toBe('2026-12-08');
  });
  it('intimação em fim de semana começa a contar na segunda', () => {
    expect(somarDiasUteis('2026-11-28', 1, new Set())).toBe('2026-11-30');
  });
  it('zero dias devolve a própria data', () => {
    expect(somarDiasUteis('2026-11-23', 0, new Set())).toBe('2026-11-23');
  });
  it('atravessa a virada do ano', () => {
    expect(somarDiasUteis('2026-12-30', 3, new Set(['2027-01-01']))).toBe('2027-01-05');
  });
  it('recusa data inválida e prazo negativo', () => {
    expect(() => somarDiasUteis('30/11/2026', 1, new Set())).toThrow();
    expect(() => somarDiasUteis('2026-02-30', 1, new Set())).toThrow();
    expect(() => somarDiasUteis('2026-11-23', -1, new Set())).toThrow();
  });
});
