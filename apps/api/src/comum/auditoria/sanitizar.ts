/**
 * Remove dados pessoais antes de gravar em `antes`/`depois` do log (FR-039; constituição V):
 * chaves sensíveis viram "[removido]" e qualquer valor com 11 dígitos seguidos (CPF) também.
 */
const CHAVES_SIGILOSAS = /cpf|senha|password|nascimento|telefone|token|codigo|cnpj_pf|hash/i;
const PADRAO_CPF = /\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/;
export const REMOVIDO = '[removido]';

export function sanitizar(valor: unknown, chave = ''): unknown {
  if (chave && CHAVES_SIGILOSAS.test(chave)) return REMOVIDO;
  if (typeof valor === 'string') return PADRAO_CPF.test(valor) ? REMOVIDO : valor;
  if (valor instanceof Date) return valor.toISOString();
  if (Array.isArray(valor)) return valor.map((v) => sanitizar(v));
  if (valor !== null && typeof valor === 'object') {
    return Object.fromEntries(
      Object.entries(valor as Record<string, unknown>).map(([k, v]) => [k, sanitizar(v, k)]),
    );
  }
  return valor;
}
