import { defineConfig, mergeConfig } from 'vitest/config';
import base from './vitest.config.js';

// Ensaio da migração MySQL → PostgreSQL (T115): sobe os DOIS bancos no próprio teste.
// Exige o cliente Prisma gerado para MySQL (`pnpm gerar`) e Docker.
export default mergeConfig(
  base,
  defineConfig({
    test: {
      include: ['test/migracao/**/*.spec.ts'],
      testTimeout: 120_000,
      hookTimeout: 300_000,
      fileParallelism: false,
    },
  }),
);
