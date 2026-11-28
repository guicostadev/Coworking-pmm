import { describe, expect, it } from 'vitest';
import {
  calcularDvCnpj,
  cnpjSchema,
  cpfSchema,
  normalizarDocumento,
  validarCnpj,
  validarCpf,
} from '../src/documentos.js';

describe('CPF', () => {
  it('aceita CPF válido, com ou sem pontuação', () => {
    expect(validarCpf('529.982.247-25')).toBe(true);
    expect(validarCpf('52998224725')).toBe(true);
  });
  it('recusa dígito verificador errado, tamanho errado e sequências repetidas', () => {
    expect(validarCpf('52998224724')).toBe(false);
    expect(validarCpf('5299822472')).toBe(false);
    expect(validarCpf('11111111111')).toBe(false);
    expect(validarCpf('')).toBe(false);
    expect(validarCpf('abcdefghijk')).toBe(false);
  });
  it('schema normaliza para só dígitos', () => {
    expect(cpfSchema.parse('529.982.247-25')).toBe('52998224725');
    expect(cpfSchema.safeParse('123').success).toBe(false);
  });
});

describe('CNPJ', () => {
  it('aceita CNPJ numérico válido', () => {
    expect(validarCnpj('11.222.333/0001-81')).toBe(true);
    expect(validarCnpj('11222333000181')).toBe(true);
  });
  it('recusa dígito errado, tamanho errado e sequências repetidas', () => {
    expect(validarCnpj('11222333000182')).toBe(false);
    expect(validarCnpj('1122233300018')).toBe(false);
    expect(validarCnpj('00000000000000')).toBe(false);
  });
  it('aceita o CNPJ alfanumérico (formato vigente desde julho de 2026)', () => {
    const base = '12ABC34501DE';
    const completo = base + calcularDvCnpj(base);
    expect(validarCnpj(completo)).toBe(true);
    expect(validarCnpj(completo.slice(0, 13) + (completo.endsWith('0') ? '1' : '0'))).toBe(false);
    expect(validarCnpj(completo.toLowerCase())).toBe(true);
  });
  it('schema normaliza para 14 caracteres em maiúsculas', () => {
    expect(cnpjSchema.parse('11.222.333/0001-81')).toBe('11222333000181');
    expect(cnpjSchema.safeParse('1').success).toBe(false);
  });
});

describe('normalizarDocumento', () => {
  it('remove pontuação e espaços e põe em maiúsculas', () => {
    expect(normalizarDocumento(' 12.abc.345/01de ')).toBe('12ABC34501DE');
  });
});
