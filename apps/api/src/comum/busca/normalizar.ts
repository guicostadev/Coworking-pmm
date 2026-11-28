/** Texto sem acento, em minúsculas e com espaços simples: a forma guardada em `texto_busca`. */
export function normalizarBusca(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

/** Monta o texto de busca de uma entidade a partir dos campos pesquisáveis. */
export function montarTextoBusca(...campos: (string | null | undefined)[]): string {
  return normalizarBusca(campos.filter(Boolean).join(' ')).slice(0, 700);
}

/**
 * Quebra o que a pessoa digitou em termos que precisam todos aparecer no texto. Termo só com
 * dígitos e pontuação (CNPJ `11.222.333/0001-81`) perde a pontuação, como é guardado.
 */
export function termosDeBusca(texto: string | undefined): string[] {
  if (!texto) return [];
  return normalizarBusca(texto)
    .split(' ')
    .filter(Boolean)
    .map((t) =>
      /^[\d./-]+$/.test(t) && /\d{5,}/.test(t.replace(/\D/g, '')) ? t.replace(/\D/g, '') : t,
    );
}
