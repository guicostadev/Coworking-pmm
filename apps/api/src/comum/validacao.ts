import { ErroNegocio } from './erros/erro-negocio.js';

/** Valida o corpo com o schema compartilhado; falha vira 400 `ENTRADA_INVALIDA` com os campos. */
interface SchemaLike<T> {
  safeParse(
    entrada: unknown,
  ):
    | { success: true; data: T }
    | { success: false; error: { issues: { path: PropertyKey[]; message: string }[] } };
}

export function analisar<T>(schema: SchemaLike<T>, entrada: unknown): T {
  const r = schema.safeParse(entrada);
  if (r.success) return r.data;
  const campos: Record<string, string> = {};
  for (const i of r.error.issues) campos[i.path.map(String).join('.') || '_'] ??= i.message;
  throw new ErroNegocio(400, 'ENTRADA_INVALIDA', 'Os dados enviados são inválidos.', {}, campos);
}

export const paraData = (iso: string): Date => new Date(`${iso}T00:00:00.000Z`);
export const deData = (d: Date): string => d.toISOString().slice(0, 10);
