import base from '../../eslint.config.mjs';

/**
 * Constituição, princípio VII (MVC + Repository + Service): só o repository acessa o banco.
 * Importar o cliente do ORM ou o `PrismaService` fora dos locais abaixo reprova o lint (e o CI).
 */
const RESTRITOS = {
  patterns: [
    {
      group: ['**/gerado/prisma/**', '@prisma/client', '@prisma/client/*'],
      message: 'Acesso ao banco só em *.repository.ts (MVC+RS, constituição VII).',
    },
    {
      group: ['**/prisma/prisma.service.js', '**/prisma/prisma.service'],
      message:
        'O PrismaService só pode ser injetado em *.repository.ts (MVC+RS, constituição VII).',
    },
  ],
};

export default [
  ...base,
  { files: ['src/**/*.ts'], rules: { 'no-restricted-imports': ['error', RESTRITOS] } },
  {
    // Camadas que podem falar com o banco: repositories, a infraestrutura do ORM, a carga inicial
    // (seed) e a ligação do Better Auth ao adaptador do banco.
    files: [
      'src/**/*.repository.ts',
      'src/comum/prisma/**',
      'src/seed/**',
      'src/seed.ts',
      'src/modulos/auth/auth.config.ts',
      'src/modulos/auth/auth.service.ts',
    ],
    rules: { 'no-restricted-imports': 'off' },
  },
];
