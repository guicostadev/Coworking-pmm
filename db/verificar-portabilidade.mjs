// Falha se uma migração SQL usar recurso que não existe igual em MySQL e PostgreSQL.
// Uso: node db/verificar-portabilidade.mjs [pasta-de-migracoes ...]
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';

export const REGRAS = [
  { nome: 'coluna gerada', re: /\bGENERATED\s+ALWAYS\b|\bAS\s*\(.*\)\s*(STORED|VIRTUAL)\b/i },
  { nome: 'trigger', re: /\bCREATE\s+(DEFINER\s*=\s*\S+\s+)?TRIGGER\b/i },
  {
    nome: 'função ou procedimento armazenado',
    re: /\bCREATE\s+(DEFINER\s*=\s*\S+\s+)?(OR\s+REPLACE\s+)?(FUNCTION|PROCEDURE)\b/i,
  },
  { nome: 'índice parcial', re: /\bCREATE\s+(UNIQUE\s+)?INDEX\b[^;]*\bWHERE\b/i },
  { nome: 'ENGINE específica do MySQL', re: /\bENGINE\s*=/i },
  {
    nome: 'AUTO_INCREMENT/SERIAL (usar UUID gerado pela aplicação)',
    re: /\bAUTO_INCREMENT\b|\bBIGSERIAL\b|\bSERIAL\b/i,
  },
];

export function semComentarios(sql) {
  return sql.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/--.*$/gm, ' ');
}

export function verificarSql(sql) {
  const limpo = semComentarios(sql);
  return REGRAS.filter((r) => r.re.test(limpo)).map((r) => r.nome);
}

function arquivosSql(pasta) {
  if (!existsSync(pasta)) return [];
  return readdirSync(pasta).flatMap((nome) => {
    const caminho = join(pasta, nome);
    return statSync(caminho).isDirectory()
      ? arquivosSql(caminho)
      : nome.endsWith('.sql')
        ? [caminho]
        : [];
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const pastas = process.argv.slice(2);
  const alvo = pastas.length ? pastas : ['apps/api/prisma/migrations'];
  let erros = 0;
  for (const arquivo of alvo.flatMap(arquivosSql)) {
    for (const problema of verificarSql(readFileSync(arquivo, 'utf8'))) {
      console.error(
        `${arquivo}: ${problema} — não portável; use a alternativa de db/portabilidade.md`,
      );
      erros++;
    }
  }
  if (erros) process.exit(1);
  console.log('Portabilidade MySQL ↔ PostgreSQL: ok');
}
