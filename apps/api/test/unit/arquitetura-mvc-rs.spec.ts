import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

/** Constituição VII: só o repository acessa o banco. O lint precisa reprovar o resto. */
async function erros(arquivo: string, codigo: string) {
  const eslint = new ESLint({ cwd: process.cwd() });
  const [r] = await eslint.lintText(codigo, { filePath: arquivo });
  return r?.messages.filter((m) => m.ruleId === 'no-restricted-imports') ?? [];
}

describe('arquitetura MVC+RS', () => {
  const importaPrismaService = `import { PrismaService } from '../../comum/prisma/prisma.service.js';\nexport const x = PrismaService;\n`;
  const importaCliente = `import { PrismaClient } from '../../gerado/prisma/client.js';\nexport const x = PrismaClient;\n`;

  it('reprova o PrismaService em service e em controller', async () => {
    expect(
      await erros('src/modulos/pessoas/pessoas.service.ts', importaPrismaService),
    ).toHaveLength(1);
    expect(
      await erros('src/modulos/pessoas/pessoas.controller.ts', importaPrismaService),
    ).toHaveLength(1);
  });

  it('reprova o cliente gerado do ORM fora do repository', async () => {
    expect(await erros('src/modulos/pessoas/pessoas.service.ts', importaCliente)).toHaveLength(1);
  });

  it('permite no repository e na infraestrutura do ORM', async () => {
    expect(
      await erros('src/modulos/pessoas/pessoas.repository.ts', importaPrismaService),
    ).toHaveLength(0);
    expect(await erros('src/comum/prisma/prisma.module.ts', importaPrismaService)).toHaveLength(0);
  });
});
