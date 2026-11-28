import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaPg } from '@prisma/adapter-pg';

export type Dialeto = 'mysql' | 'postgres';

export function dialetoDaUrl(url: string): Dialeto {
  if (/^mysql:\/\//i.test(url)) return 'mysql';
  if (/^postgres(ql)?:\/\//i.test(url)) return 'postgres';
  // A mensagem não inclui a URL: ela carrega usuário e senha do banco.
  throw new Error('DATABASE_URL deve começar com mysql://, postgres:// ou postgresql://');
}

/**
 * Adaptador do Prisma conforme o banco da URL (MySQL agora, PostgreSQL depois).
 * O cliente gerado precisa ser do mesmo dialeto: `prisma generate` com schema.prisma (MySQL)
 * ou com o schema derivado por `scripts/schema-postgres.mjs`.
 */
export function criarAdaptador(url: string): PrismaMariaDb | PrismaPg {
  return dialetoDaUrl(url) === 'mysql' ? new PrismaMariaDb(url) : new PrismaPg(url);
}
