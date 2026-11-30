export interface ResultadoTabela {
  tabela: string;
  origem: number;
  destino: number;
  ok: boolean;
}
export function migrar(opcoes: {
  origemUrl: string;
  destinoUrl: string;
  soVerificar?: boolean;
  lote?: number;
  log?: (mensagem: string) => void;
}): Promise<{ tabelas: ResultadoTabela[]; ok: boolean }>;
export function paraPostgres(valor: unknown, tipo: string): unknown;
export function normalizar(valor: unknown, tipo: string): string;
export function ordenarTabelas(
  tabelas: string[],
  arestas: { filha: string; pai: string }[],
): string[];
export function ordenarAutoReferencia<T extends Record<string, unknown>>(
  linhas: T[],
  colunaId: string,
  colunasFk: string[],
): T[];
