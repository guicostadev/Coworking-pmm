# Plano de Implementação: Credenciamento e autorizações de uso

**Feature**: `001-credenciamento-e-autorizacoes` | **Data**: 2026-11-27 (revisado: frontend e backend separados) | **Spec**: `specs/001-credenciamento-e-autorizacoes/spec.md` (aprovada em 2026-11-27; emendas de login nas sessões 5 e 6)

## Resumo
Base do sistema do Coworking Público Impulso Maringá: funcionamento e espaços, editais, modalidades e ações, cadastro de pessoas e organizações, autorizações com aprovação pelo gestor e aceite (terminal ou SEI), situação de acesso calculada, decisões administrativas, perfis configuráveis, importação e governança de dados pessoais.

Abordagem (decisão do responsável pelo produto): **frontend Next.js** e **API NestJS** separados, num monorepo com um pacote de contratos compartilhado; **login por usuário e senha** do próprio sistema; **MySQL** no início com o modelo e as migrações preparados para **PostgreSQL**. Regras de negócio só na API; regras críticas garantidas no banco com recursos que existem nos dois bancos.

## Contexto técnico
- **Linguagem / versão**: TypeScript 5.x/6.x `strict` nos dois apps; Node.js na linha LTS ativa (fixada nos `Dockerfile`).
- **Dependências principais**:
  - `apps/api`: NestJS 12 (Express), Prisma ORM 7, Better Auth (plugin `username`, adaptador Prisma), `@nestjs/swagger`, `@nestjs/schedule`, `nestjs-pino`, `helmet`, `nodemailer`, `papaparse`.
  - `apps/web`: Next.js 16 (App Router), React 19, React Hook Form, Design System PMM v1.5.0 (CSS e JS oficiais).
  - `packages/contratos`: Zod (schemas de entrada e saída), enum de permissões, códigos de erro.
  - Detalhes e alternativas: `research.md`.
- **Armazenamento**: MySQL 8.4 LTS agora; PostgreSQL depois (research R5, R6). Volume de arquivos criptografado para fotos e termos.
- **Testes**: API — unitários (Vitest), integração com Testcontainers em **MySQL e PostgreSQL**, contrato HTTP com Supertest. Web — Vitest + Testing Library; ponta a ponta com Playwright + axe-core.
- **Plataforma alvo / hospedagem**: contêineres Docker `web`, `api`, `worker` e `proxy` (nginx) no datacenter da Prefeitura; banco gerenciado pela TI. Mesmo domínio para web e API (`/` e `/api`).
- **Metas de desempenho**: busca < 1 s com 5.000 pessoas (SC-007); situação de acesso < 300 ms na API (SC-002); importação de 300 linhas < 2 min (meta de desempenho, sem SC na spec).
- **Restrições**: sem CPF, nascimento, telefone ou senha em logs, URLs ou mensagens (CPF de busca vai no corpo de `POST`); sessão por cookie `HttpOnly` com CSRF; sem 2FA (decisão do responsável); eMAG + WCAG 2.2 AA; data simulada (`APP_HOJE`) só em homologação.
- **Escala / escopo**: ~100 acessos por dia, até 5.000 pessoas, dezenas de servidores.

## Constitution Check
*Avaliado antes da Fase 0 e reavaliado após a Fase 1 (constituição v3.0.1); reavaliado em 2026-11-28 com a v3.2.0 (princípios VII, MVC+RS, e IX, Design System): ver linhas VII e IX e as tarefas T130 e T131.*

| Princípio | Atende? | Observação |
|---|---|---|
| I. Spec antes do código | ✅ | Spec aprovada; emendas de login (sessões 5 e 6) registradas antes do plano. |
| II. Fatias verticais | ✅ | Tarefas por US1–US8, cada uma atravessando API, contratos e tela; US1–US3 formam o MVP. |
| III. Testes guiados por aceite | ✅ | `calcularSituacao`, vagas, `ocupacao_vigente`, dias úteis e permissões testados antes; cenários Dado/Quando/Então viram testes de API e de ponta a ponta. |
| IV. Integridade de dados e do tempo | ✅ | Unicidade por chave primária em `ocupacao_vigente`, vagas com `SELECT … FOR UPDATE`, auditoria na transação, feriados. |
| V. Privacidade e LGPD | ✅ | Criptografia de campo e índice cego feitos na API (independem do banco); retenção automática; exportação vinculada a requisição. Base legal a confirmar com o DPO. |
| VI. Impessoalidade e devido processo | ✅ | Decisões só por ação humana com processo SEI, autoridade, data e fundamentação. |
| VII. Simplicidade (duas aplicações, regras no backend, banco portável, **API em MVC+RS**) | ✅ com justificativas | Ver *Rastreamento de complexidade*. Módulos novos nascem em MVC+RS; os da US1 e da fundação são adequados na T131; lint impede o ORM fora do repository. |
| VIII. Acessível, pt-BR | ✅ | axe-core no CI. |
| IX. Design System PMM é a fonte única | ✅ | Pacote oficial v1.5.0 instalado em `apps/web` (T130): tokens, componentes `mn-*`, logotipo oficial, ícones e tema escuro; telas ajustadas aos modelos do DS em 2026-11-30. Pendentes: fonte Made Tommy e favicon (arquivos da SECOM). |

## Estrutura do projeto

### Documentação desta feature
```
specs/001-credenciamento-e-autorizacoes/
├── spec.md
├── plan.md               # este arquivo
├── research.md           # decisões R1–R15
├── data-model.md         # tabelas, portabilidade, cálculo de situação, permissões
├── contracts/
│   └── api-rest.md       # endpoints, permissões, erros, rotinas, rotas de tela
├── quickstart.md         # roteiro de validação manual
└── tasks.md              # próxima etapa
```

### Código-fonte
```
apps/
├── api/                              # NestJS 12
│   ├── prisma/
│   │   ├── schema.prisma             # provider mysql (postgresql na migração)
│   │   └── migrations/
│   ├── src/
│   │   ├── main.ts  app.module.ts
│   │   ├── modulos/
│   │   │   ├── coworking/   editais/   pessoas/
│   │   │   ├── autorizacoes/ (situacao.ts — função pura)
│   │   │   ├── decisoes/    equipe/    importacao/
│   │   │   ├── auditoria/   lgpd/      auth/ (Better Auth montado)
│   │   │   (cada módulo, em MVC+RS: *.controller.ts, *.view.ts, *.service.ts,
│   │   │    *.repository.ts, *.module.ts; só o repository importa o Prisma)
│   │   ├── comum/  (guards de permissão, filtro de erros, interceptador de auditoria,
│   │   │            cripto, arquivos, notificacoes, calendario, prisma)
│   │   └── worker.ts                 # entrada do contêiner worker (@nestjs/schedule)
│   └── test/  unit/  integracao/ (matriz MySQL e PostgreSQL)  contrato/
├── web/                              # Next.js 16
│   ├── app/
│   │   ├── (auth)/entrar/  trocar-senha/
│   │   ├── (painel)/ coworking/ editais/ pessoas/ autorizacoes/ recepcao/
│   │   │            decisoes/ equipe/ importacao/ dados-pessoais/  layout.tsx
│   │   └── terminal/aceite/[indicacaoId]/
│   ├── src/ api-cliente/ (fetch tipado com os contratos)  ui/ds-pmm/
│   └── e2e/  (Playwright por user story + a11y)
packages/
└── contratos/   (schemas Zod, tipos, permissões, códigos de erro)
docker/          (Dockerfiles web, api, worker; nginx; compose com mysql, postgres de teste, mailpit)
db/portabilidade.md   (lista de SQL específico e equivalentes no PostgreSQL)
```

## Fase 0 — Pesquisa
Concluída: `research.md` (R1–R15), revisada para a nova stack. Sem pendências bloqueantes.

## Fase 1 — Design e contratos
Concluída:
1. Entidades → `data-model.md` (tipos lógicos portáveis; `ocupacao_vigente` no lugar de coluna gerada; tabelas de autenticação do Better Auth).
2. Endpoints → `contracts/api-rest.md` (permissão, entrada, erros e FR de cada endpoint; rotinas; rotas de tela).
3. Cenários de aceite → `quickstart.md`.
4. Constitution Check reavaliado com a v3.0.1: sem novas violações.

## Plano de migração para PostgreSQL (preparado desde já)
1. CI roda os testes de integração nos dois bancos em todo PR.
2. Na migração: trocar `provider`, gerar migração inicial limpa para PostgreSQL, aplicar os SQL de `db/portabilidade.md`, copiar os dados com script de exportação/importação por tabela (UUIDs, datas UTC e bytes cifrados não mudam), validar contagens e somas de verificação, trocar a conexão.
3. Busca sem acento: ativar a implementação `unaccent` do repositório de busca.

## Riscos e mitigação
| Risco | Mitigação |
|---|---|
| Integração Better Auth ↔ NestJS é comunitária | Montar pelo handler Node oficial num controlador próprio; integração comunitária só como conveniência (research R7) |
| Diferenças de comportamento entre MySQL e PostgreSQL | Regras de portabilidade (R6) + testes de integração nos dois bancos desde o início |
| Senhas fracas ou reutilizadas pela equipe | Política de senha, bloqueio por tentativas, expiração da sessão por inatividade e log de auditoria |
| Base legal e retenção ainda não validadas (README P03, P04) | Prazos configuráveis; seeds marcados "a validar com o DPO" |
| E-mail da Prefeitura indisponível | Erro claro; aceite via SEI como alternativa; senha provisória pode ser entregue pelo administrador |

## Rastreamento de complexidade

| Violação ou custo extra | Por que é necessário | Alternativa mais simples rejeitada porque |
|---|---|---|
| Duas aplicações (web e API) + pacote de contratos | Decisão do responsável pelo produto (constituição v3.0.0) | Um app só foi descartado pelo produto; contratos duplicados gerariam divergência |
| Contêiner `worker` separado | Retenção (FR-042) e avisos (FR-023) sem depender de telas, sem duplicar execução com várias réplicas da API | Agendar dentro da API: roda N vezes com N réplicas |
| Testes de integração em dois bancos | Migração prevista para PostgreSQL | Testar só MySQL deixaria a incompatibilidade aparecer só na migração |
| Criptografia de campo + índice cego de CPF | README exige criptografia em repouso; busca e unicidade por CPF obrigatórias | Só criptografia de disco não protege dumps nem consultas indevidas |
