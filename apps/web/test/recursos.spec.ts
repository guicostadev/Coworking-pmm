import { describe, expect, it } from 'vitest';
import { modoMvp } from '../src/painel/recursos';

describe('modoMvp', () => {
  it('é o padrão e só MVP=0 libera os recursos pós-MVP', () => {
    expect(modoMvp({})).toBe(true);
    expect(modoMvp({ MVP: '1' })).toBe(true);
    expect(modoMvp({ MVP: '0' })).toBe(false);
  });
});
