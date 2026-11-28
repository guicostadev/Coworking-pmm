export const TABELA_SOMENTE_INSERCAO: string;
export function tabelasDoSchema(schema: string): string[];
export function gerarGrants(opcoes: {
  dialeto: 'mysql' | 'postgres';
  usuario: string;
  senha: string;
  banco: string;
  tabelas: string[];
}): string[];
