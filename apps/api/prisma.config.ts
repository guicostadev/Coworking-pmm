import { defineConfig } from 'prisma/config';

// DATABASE_URL: banco da aplicação. SHADOW_DATABASE_URL: banco descartável que o Prisma usa
// para conferir se as migrações batem com o schema (só CI e desenvolvimento).
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: {
    url: process.env.DATABASE_URL ?? 'mysql://coworking:coworking@localhost:3306/coworking',
    shadowDatabaseUrl: process.env.SHADOW_DATABASE_URL,
  },
});
