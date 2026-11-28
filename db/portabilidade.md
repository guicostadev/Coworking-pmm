# Portabilidade MySQL ↔ PostgreSQL

O sistema começa em **MySQL 8.4** e deve migrar para **PostgreSQL** (research R5 e R6 da feature 001). Esta lista reúne todo SQL específico de um banco que entrar nas migrações, com o equivalente no outro.

## Regras

1. Só tipos com mapeamento nos dois bancos (`String` com `@db.VarChar`, `@db.Text`, `@db.Date`, `Int`, `Boolean`, `DateTime` em UTC, `Bytes`, `Json`, enums do Prisma, UUID v7 gerado pela aplicação em `VarChar(36)`).
   O schema único é `apps/api/prisma/schema.prisma` (MySQL). A versão PostgreSQL é derivada por `apps/api/scripts/schema-postgres.mjs` (só troca o `provider`), e o CI roda a suíte com os dois clientes gerados.
2. **Proibido** nas migrações: colunas geradas, índices parciais, triggers, funções e procedimentos armazenados. `pnpm check:portabilidade` falha o CI se algum aparecer.
3. `CHECK` só em SQL padrão, em migrações próprias, e **cada um é registrado na tabela abaixo**.
4. Travas por `SELECT … FOR UPDATE` dentro de transação interativa do Prisma.
5. Busca sem acento: collation `utf8mb4_0900_ai_ci` no MySQL; `unaccent` + índice no PostgreSQL, isolada no repositório de busca.

## SQL específico registrado

| Migração          | O que é | MySQL | PostgreSQL |
| ----------------- | ------- | ----- | ---------- |
| _(nenhuma ainda)_ |         |       |            |
