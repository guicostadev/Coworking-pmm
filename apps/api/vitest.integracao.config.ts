import { defineConfig, mergeConfig } from 'vitest/config';
import base from './vitest.config.js';

// Testes de integração: um banco por execução (Testcontainers ou TEST_DATABASE_URL).
// Rodam com DB=mysql e DB=postgres (matriz do CI).
export default mergeConfig(
  base,
  defineConfig({
    test: {
      include: ['test/integracao/**/*.spec.ts'],
      globalSetup: ['test/suporte/global-setup.ts'],
      testTimeout: 60_000,
      hookTimeout: 180_000,
      fileParallelism: false,
    },
  }),
);
