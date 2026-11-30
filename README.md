# Coworking-pmm

Sistema de gestão do **Espaço Coworking Público Impulso Maringá** (AMTECH — Prefeitura de Maringá-PR), gratuito e regido pelo Decreto nº 1846/2026.

Desenvolvimento orientado a especificações (estilo GitHub Spec Kit). A documentação de produto está em [`specs/README.md`](specs/README.md); o plano para fechar o MVP, em `specs/001-credenciamento-e-autorizacoes/plano-mvp.md`.

## Testar localmente (um comando)

Pré-requisito: [Docker](https://docs.docker.com/get-docker/) com Compose v2. Nada mais precisa estar instalado.

```bash
docker compose up -d --build --wait
```

A primeira vez demora alguns minutos (compila web e API). O comando só volta quando tudo está pronto: o banco sobe, as migrações rodam, a carga inicial de homologação é aplicada e só então entram a API, o worker e o site.

| O quê                      | Endereço                           |
| -------------------------- | ---------------------------------- |
| Sistema                    | http://localhost:8080              |
| E-mails enviados (Mailpit) | http://localhost:8025              |
| Teste de vida da API       | http://localhost:8080/api/v1/saude |

### Contas de teste

Todas usam a senha `homologacao-2026!` (só para o ambiente local, nunca em produção).

| Usuário  | Perfil               | O que faz no sistema                                                  |
| -------- | -------------------- | --------------------------------------------------------------------- |
| `ana`    | Administradora       | Configura espaço, editais e equipe; registra decisões administrativas |
| `rafael` | Autorizador (gestor) | Aprova pessoas, aceites via SEI, renovações e mudanças                |
| `carla`  | Atendimento          | Cadastra pessoas e organizações, emite autorizações, registra aceites |
| `bruno`  | Recepção             | Consulta a situação de acesso e a foto                                |

Os e-mails do sistema (código de aceite, senha provisória, redefinição de senha) não saem da máquina: aparecem no Mailpit.

### Comandos do dia a dia

```bash
docker compose ps                         # estado dos serviços
docker compose logs -f api                # logs da API (sem CPF, senha ou telefone)
docker compose down                       # para tudo e mantém os dados
docker compose down -v                    # para tudo e APAGA banco e arquivos (começa do zero)
docker compose up -d --build --wait       # sobe de novo; a carga inicial não duplica nada
```

Opções, por variável de ambiente (valem só em homologação):

```bash
APP_HOJE=2027-02-14 docker compose up -d --wait     # simula a data de hoje (vigências, suspensões, vencimentos)
SEED_CONTA_PROVISORIA=1 docker compose up -d --wait # cria a conta "provisoria" (testa a troca obrigatória de senha)
docker compose --profile postgres up -d             # sobe também um PostgreSQL de teste (DATABASE_URL precisa apontar para ele)
```

### Problemas comuns

- **Porta 8080 ou 8025 ocupada**: pare o que usa a porta ou mude o mapeamento em `docker-compose.yml`.
- **Não entra mesmo com a senha certa**: depois de 5 erros a conta bloqueia por 15 minutos; use `docker compose down -v` para zerar.
- **Mudou o código e nada mudou**: use `--build` (`docker compose up -d --build --wait`).
- **Falha ao subir**: `docker compose logs migrar semear api` mostra o motivo (banco que não ficou pronto, por exemplo).

## Desenvolvimento

```bash
corepack enable && pnpm install
pnpm --filter @coworking/contratos build
pnpm lint && pnpm typecheck && pnpm test
pnpm --filter @coworking/api test:integracao   # exige Docker; DB=postgres para o outro banco
pnpm --filter @coworking/api test:migracao     # ensaio da migração MySQL → PostgreSQL (exige Docker)
pnpm --filter @coworking/web exec playwright test   # E2E e acessibilidade, com o ambiente acima no ar
```

## Estrutura

| Pasta                           | Conteúdo                                                                                  |
| ------------------------------- | ----------------------------------------------------------------------------------------- |
| `apps/api`                      | Backend NestJS (API REST em `/api/v1`) e `worker` de rotinas agendadas                    |
| `apps/web`                      | Frontend Next.js (Design System PMM)                                                      |
| `packages/contratos`            | Schemas Zod, permissões e códigos de erro compartilhados                                  |
| `docker/`, `docker-compose.yml` | Imagens, nginx (`/` e `/api` no mesmo domínio) e ambiente local de homologação            |
| `db/`                           | Regras de portabilidade MySQL → PostgreSQL, verificador e passo a passo da migração       |
| `specs/`                        | Constituição, referências (Regimento, README do controle de acesso, protótipo) e features |

## Estado

Feature `001-credenciamento-e-autorizacoes`: API, telas e testes das histórias US1 a US6 e US8 entregues; em fechamento do MVP (US1 a US6). Acompanhe em `specs/001-credenciamento-e-autorizacoes/tasks.md`.
