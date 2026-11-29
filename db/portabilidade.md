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

| Migração                                      | O que é                                                              | MySQL                                                                                                                      | PostgreSQL                                                                                                                                                                                                                                                          |
| --------------------------------------------- | -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `20261204000000_us5_decisoes_administrativas` | `CHECK` da suspensão: `suspensao_dias` nulo ou entre 5 e 30 (FR-029) | `CONSTRAINT decisao_administrativa_suspensao_dias_check CHECK (suspensao_dias IS NULL OR suspensao_dias BETWEEN 5 AND 30)` | O mesmo `CHECK`, em SQL padrão; só muda a aspa dos identificadores (`"suspensao_dias"` no lugar de crase). A API também valida o intervalo (`SUSPENSAO_FORA_DO_INTERVALO`), então a regra vale mesmo no PostgreSQL de teste, criado por `db push` sem este `CHECK`. |
