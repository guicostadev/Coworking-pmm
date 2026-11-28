/** Violação de chave única (P2002), reconhecida sem importar o cliente do ORM. */
export const ehViolacaoDeUnicidade = (e: unknown): boolean =>
  (e as { code?: string })?.code === 'P2002';
