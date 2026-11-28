import { z } from 'zod';

export const paginacaoQuerySchema = z.object({
  pagina: z.coerce.number().int().min(1).default(1),
  tamanho: z.coerce.number().int().min(1).max(100).default(20),
});

export type PaginacaoQuery = z.infer<typeof paginacaoQuerySchema>;

export interface Pagina<T> {
  itens: T[];
  total: number;
  pagina: number;
}
