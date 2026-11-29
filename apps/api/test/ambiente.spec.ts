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

  it('usa o fuso de Maringá (UTC-3), não o UTC: a virada do dia é à meia-noite local', () => {
    process.env.APP_AMBIENTE = 'producao';
    // 23:00 do dia 31/03 em Maringá já é 02:00 de 01/04 em UTC.
    expect(hojeIso(new Date('2026-04-01T02:00:00Z'))).toBe('2026-03-31');
    expect(hojeIso(new Date('2026-04-01T02:59:59Z'))).toBe('2026-03-31');
    expect(hojeIso(new Date('2026-04-01T03:00:00Z'))).toBe('2026-04-01');
    expect(hojeIso(new Date('2026-12-31T23:30:00Z'))).toBe('2026-12-31');
  });
});
