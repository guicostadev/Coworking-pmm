import { defineConfig, mergeConfig } from 'vitest/config';
import base from './vitest.config.js';

// Testes de integração: exigem Docker (Testcontainers). Rodam com DB=mysql e DB=postgres.
export default mergeConfig(
  base,
  defineConfig({
    test: {
      include: ['test/integracao/**/*.spec.ts'],
      testTimeout: 120_000,
      hookTimeout: 180_000,
      fileParallelism: false,
    },
  }),
);
