import type { TestProject } from 'vitest/node';
import { iniciarBanco, type BancoDeTeste } from './bancos.js';
import { aplicarSchema } from './schema.js';

declare module 'vitest' {
  export interface ProvidedContext {
    bancoUrl: string;
    bancoTipo: 'mysql' | 'postgres';
  }
}

let banco: BancoDeTeste | undefined;

/** Sobe UM banco para toda a suíte de integração e aplica o schema uma vez. */
export async function setup(project: TestProject): Promise<void> {
  banco = await iniciarBanco();
  if (banco.novo) aplicarSchema(banco.tipo, banco.url);
  project.provide('bancoUrl', banco.url);
  project.provide('bancoTipo', banco.tipo);
}

export async function teardown(): Promise<void> {
  await banco?.parar();
}
