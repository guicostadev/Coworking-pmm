// Gera os GRANTs do usuário da aplicação (FR-039): a tabela de auditoria é somente inserção.
// Uso:  node scripts/gerar-grants.mjs mysql|postgres <usuario> <senha> <banco>
// As tabelas vêm dos `@@map` do schema.prisma, então novas tabelas entram sozinhas.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const TABELA_SOMENTE_INSERCAO = 'registro_auditoria';

export function tabelasDoSchema(schema) {
  return [...schema.matchAll(/@@map\("([a-z_]+)"\)/g)].map((m) => m[1]);
}

const escapar = (s) => s.replace(/'/g, "''");

export function gerarGrants({ dialeto, usuario, senha, banco, tabelas }) {
  const privilegios = (t) =>
    t === TABELA_SOMENTE_INSERCAO ? 'SELECT, INSERT' : 'SELECT, INSERT, UPDATE, DELETE';
  if (dialeto === 'mysql') {
    return [
      `CREATE USER IF NOT EXISTS '${escapar(usuario)}'@'%' IDENTIFIED BY '${escapar(senha)}'`,
      ...tabelas.map(
        (t) => `GRANT ${privilegios(t)} ON \`${banco}\`.\`${t}\` TO '${escapar(usuario)}'@'%'`,
      ),
    ];
  }
  // PostgreSQL: idempotente (pode rodar de novo depois de uma migração). O REVOKE antes do GRANT
  // garante que a tabela de auditoria fique só com SELECT e INSERT, mesmo que já tenha mais.
  return [
    `DO $$ BEGIN IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = '${escapar(usuario)}') THEN CREATE ROLE "${usuario}" LOGIN; END IF; END $$`,
    `ALTER ROLE "${usuario}" LOGIN PASSWORD '${escapar(senha)}'`,
    `GRANT USAGE ON SCHEMA public TO "${usuario}"`,
    ...tabelas.flatMap((t) => [
      `REVOKE ALL ON "${t}" FROM "${usuario}"`,
      `GRANT ${privilegios(t)} ON "${t}" TO "${usuario}"`,
    ]),
  ];
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [dialeto, usuario, senha, banco] = process.argv.slice(2);
  if (!['mysql', 'postgres'].includes(dialeto) || !usuario || !senha || !banco) {
    console.error('Uso: node scripts/gerar-grants.mjs mysql|postgres <usuario> <senha> <banco>');
    process.exit(1);
  }
  const pasta = join(dirname(fileURLToPath(import.meta.url)), '../prisma');
  const tabelas = tabelasDoSchema(readFileSync(join(pasta, 'schema.prisma'), 'utf8'));
  console.log(
    gerarGrants({ dialeto, usuario, senha, banco, tabelas })
      .map((s) => `${s};`)
      .join('\n'),
  );
}
