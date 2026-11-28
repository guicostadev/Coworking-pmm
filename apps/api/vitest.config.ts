import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

// SWC preserva os metadados de decoradores exigidos pela injeção de dependência do NestJS.
// Testes unitários e de contrato: sem Docker. Integração: vitest.integracao.config.ts.
export default defineConfig({
  test: {
    globals: false,
    env: { LOG_NIVEL: 'silent' },
    include: ['test/*.spec.ts', 'test/unit/**/*.spec.ts', 'test/contrato/**/*.spec.ts'],
    testTimeout: 30000,
  },
  plugins: [
    swc.vite({
      module: { type: 'es6' },
      jsc: {
        target: 'es2022',
        parser: { syntax: 'typescript', decorators: true },
        transform: { legacyDecorator: true, decoratorMetadata: true },
      },
    }),
  ],
});
