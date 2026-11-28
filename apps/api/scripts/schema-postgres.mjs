// Deriva prisma/schema.postgres.prisma do schema MySQL (fonte única). Uso:
//   node scripts/schema-postgres.mjs && prisma generate --schema prisma/schema.postgres.prisma
// Usado pelo CI para rodar a mesma suíte em PostgreSQL e, na migração, para gerar a linha de base.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export function paraPostgres(schema) {
  if (!/provider\s*=\s*"mysql"/.test(schema))
    throw new Error('O schema de origem deve usar provider mysql');
  return schema.replace(/provider\s*=\s*"mysql"/, 'provider = "postgresql"');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const pasta = join(dirname(fileURLToPath(import.meta.url)), '../prisma');
  const saida = join(pasta, 'schema.postgres.prisma');
  writeFileSync(saida, paraPostgres(readFileSync(join(pasta, 'schema.prisma'), 'utf8')));
  console.log(`Gerado ${saida}`);
}
