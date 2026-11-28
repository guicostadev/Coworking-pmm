import { z } from 'zod';

/** Remove pontuação e espaços e põe em maiúsculas (o CNPJ pode ter letras desde jul/2026). */
export function normalizarDocumento(valor: string): string {
  return valor.replace(/[^0-9A-Za-z]/g, '').toUpperCase();
}

function todosIguais(s: string): boolean {
  return s.split('').every((c) => c === s[0]);
}

function dvCpf(digitos: number[], pesoInicial: number): number {
  const soma = digitos.reduce((acc, d, i) => acc + d * (pesoInicial - i), 0);
  const resto = (soma * 10) % 11;
  return resto === 10 ? 0 : resto;
}

export function validarCpf(valor: string): boolean {
  const cpf = normalizarDocumento(valor);
  if (!/^\d{11}$/.test(cpf) || todosIguais(cpf)) return false;
  const d = cpf.split('').map(Number);
  return dvCpf(d.slice(0, 9), 10) === d[9] && dvCpf(d.slice(0, 10), 11) === d[10];
}

const PESOS_CNPJ = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

function valorCnpj(c: string): number {
  return c.charCodeAt(0) - 48; // 0–9 → 0–9; A–Z → 17–42 (regra do CNPJ alfanumérico)
}

function dvUnico(base: string, pesos: number[]): number {
  const soma = base.split('').reduce((acc, c, i) => acc + valorCnpj(c) * (pesos[i] as number), 0);
  const resto = soma % 11;
  return resto < 2 ? 0 : 11 - resto;
}

/** Dois dígitos verificadores de uma base de 12 caracteres (numérica ou alfanumérica). */
export function calcularDvCnpj(base12: string): string {
  const base = normalizarDocumento(base12);
  if (!/^[0-9A-Z]{12}$/.test(base)) throw new Error('A base do CNPJ deve ter 12 caracteres');
  const d1 = dvUnico(base, PESOS_CNPJ.slice(1));
  const d2 = dvUnico(base + d1, PESOS_CNPJ);
  return `${d1}${d2}`;
}

export function validarCnpj(valor: string): boolean {
  const cnpj = normalizarDocumento(valor);
  if (!/^[0-9A-Z]{12}\d{2}$/.test(cnpj) || todosIguais(cnpj)) return false;
  return calcularDvCnpj(cnpj.slice(0, 12)) === cnpj.slice(12);
}

export const cpfSchema = z
  .string()
  .transform(normalizarDocumento)
  .refine(validarCpf, { message: 'CPF inválido' });

export const cnpjSchema = z
  .string()
  .transform(normalizarDocumento)
  .refine(validarCnpj, { message: 'CNPJ inválido' });
