import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { paraPostgres } from '../../scripts/schema-postgres.mjs';
import type { TipoBanco } from './bancos.js';

const RAIZ_API = join(dirname(fileURLToPath(import.meta.url)), '../..');

/** Aplica o schema num banco novo: migrações no MySQL; `db push` do schema derivado no PostgreSQL. */
export function aplicarSchema(tipo: TipoBanco, url: string): void {
  const env = { ...process.env, DATABASE_URL: url };
  if (tipo === 'mysql') {
    execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
      cwd: RAIZ_API,
      env,
      stdio: 'pipe',
    });
    return;
  }
  const arquivo = join(RAIZ_API, 'prisma/schema.postgres.prisma');
  if (!existsSync(arquivo)) {
    writeFileSync(
      arquivo,
      paraPostgres(readFileSync(join(RAIZ_API, 'prisma/schema.prisma'), 'utf8')),
    );
  }
  execFileSync(
    'pnpm',
    [
      'exec',
      'prisma',
      'db',
      'push',
      '--schema',
      'prisma/schema.postgres.prisma',
      '--accept-data-loss',
    ],
    { cwd: RAIZ_API, env, stdio: 'pipe' },
  );
}
