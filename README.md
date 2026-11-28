# Coworking-pmm

Sistema de gestão do **Espaço Coworking Público Impulso Maringá** (AMTECH — Prefeitura de Maringá-PR), gratuito e regido pelo Decreto nº 1846/2026.

Desenvolvimento orientado a especificações (estilo GitHub Spec Kit). Comece por [`specs/README.md`](specs/README.md).

## Estrutura

| Pasta                           | Conteúdo                                                                                  |
| ------------------------------- | ----------------------------------------------------------------------------------------- |
| `apps/api`                      | Backend NestJS (API REST em `/api/v1`) e `worker` de rotinas agendadas                    |
| `apps/web`                      | Frontend Next.js (Design System PMM)                                                      |
| `packages/contratos`            | Schemas Zod, permissões e códigos de erro compartilhados                                  |
| `docker/`, `docker-compose.yml` | Imagens, nginx (`/` e `/api` no mesmo domínio) e ambiente de homologação                  |
| `db/`                           | Regras de portabilidade MySQL → PostgreSQL e verificador                                  |
| `specs/`                        | Constituição, referências (Regimento, README do controle de acesso, protótipo) e features |

## Primeiros passos

```bash
corepack enable && pnpm install
pnpm --filter @coworking/contratos build
pnpm lint && pnpm typecheck && pnpm test
docker compose up -d --build        # http://localhost:8080 (e-mails em http://localhost:8025)
pnpm --filter @coworking/api test:integracao   # exige Docker; DB=postgres para o outro banco
```

## Estado

Feature `001-credenciamento-e-autorizacoes`: fase de preparação (T001–T008) concluída; fundação (T009–T029) é a próxima. Acompanhe em `specs/001-credenciamento-e-autorizacoes/tasks.md`.
