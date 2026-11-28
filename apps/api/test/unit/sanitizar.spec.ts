import { describe, expect, it } from 'vitest';
import { REMOVIDO, sanitizar } from '../../src/comum/auditoria/sanitizar.js';

describe('sanitizar (log de auditoria sem dados pessoais)', () => {
  it('remove CPF, nascimento, telefone, senha e códigos pelo nome do campo', () => {
    const r = sanitizar({
      nome: 'Maria',
      cpf: '52998224725',
      cpfCifrado: 'xx',
      nascimento: '2000-01-01',
      telefone: '44999990000',
      senha: 'abc',
      codigoConfirmacao: '123456',
    }) as Record<string, unknown>;
    expect(r.nome).toBe('Maria');
    for (const k of ['cpf', 'cpfCifrado', 'nascimento', 'telefone', 'senha', 'codigoConfirmacao']) {
      expect(r[k], k).toBe(REMOVIDO);
    }
  });

  it('remove CPF escondido em texto livre, com ou sem pontuação', () => {
    expect(sanitizar({ observacao: 'ver 529.982.247-25 do titular' })).toEqual({
      observacao: REMOVIDO,
    });
    expect(sanitizar({ observacao: 'doc 52998224725' })).toEqual({ observacao: REMOVIDO });
    expect(sanitizar({ observacao: 'sala 12, 3 pessoas' })).toEqual({
      observacao: 'sala 12, 3 pessoas',
    });
  });

  it('percorre objetos aninhados, listas e datas', () => {
    const r = sanitizar({ a: { b: [{ cpf: '1' }, { ok: new Date('2026-11-28T00:00:00Z') }] } });
    expect(r).toEqual({ a: { b: [{ cpf: REMOVIDO }, { ok: '2026-11-28T00:00:00.000Z' }] } });
  });

  it('mantém números, booleanos e nulos', () => {
    expect(sanitizar({ vagas: 40, ativo: true, fim: null })).toEqual({
      vagas: 40,
      ativo: true,
      fim: null,
    });
  });
});
