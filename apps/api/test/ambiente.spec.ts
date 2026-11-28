import { afterEach, describe, expect, it } from 'vitest';
import { hojeIso } from '../src/comum/config/ambiente.js';

describe('hojeIso (APP_HOJE)', () => {
  afterEach(() => {
    delete process.env.APP_HOJE;
    delete process.env.APP_AMBIENTE;
  });

  it('usa a data simulada em homologação', () => {
    process.env.APP_AMBIENTE = 'homologacao';
    process.env.APP_HOJE = '2027-02-14';
    expect(hojeIso()).toBe('2027-02-14');
  });

  it('ignora a data simulada em produção', () => {
    process.env.APP_AMBIENTE = 'producao';
    process.env.APP_HOJE = '2027-02-14';
    expect(hojeIso(new Date('2026-11-27T12:00:00Z'))).toBe('2026-11-27');
  });
});
