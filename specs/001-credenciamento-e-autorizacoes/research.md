# Pesquisa (Fase 0): Credenciamento e autorizações de uso

**Feature**: `001-credenciamento-e-autorizacoes` | **Data**: 2026-11-27 (revisada após a mudança de stack) | **Plano**: `plan.md`

Cada item: decisão, motivo, alternativas. Versões conferidas em 2026-11-27; os números exatos ficam fixados nos `package.json` e `Dockerfile` na primeira tarefa de setup.

**Stack definida pelo responsável pelo produto (2026-11-27)**: frontend e backend separados; frontend em Next.js; backend em NestJS; login por usuário e senha, sem LDAP; MySQL no início, com migração prevista para PostgreSQL.

---

## R1. Organização do repositório
- **Decisão**: monorepo com `pnpm workspaces` e três pacotes: `apps/web` (Next.js), `apps/api` (NestJS) e `packages/contratos` (schemas Zod, tipos, códigos de erro e enum de permissões, usados pelos dois lados).
- **Motivo**: uma única fonte para validações e tipos evita divergência entre tela e API; a equipe interna mantém um só repositório.
- **Alternativas**: dois repositórios (contratos duplicados ou publicados como pacote — mais atrito); Nx/Turborepo completos (útil depois, desnecessário agora).

## R2. Backend
- **Decisão**: **NestJS 12** (linha atual, ESM), servidor HTTP Express, API REST versionada em `/api/v1`, documentação OpenAPI gerada com `@nestjs/swagger`. Validação das entradas com os schemas Zod do pacote `contratos` (o NestJS 12 aceita validação por Standard Schema).
- **Motivo**: escolha do responsável pelo produto; a linha 12 é a que recebe suporte ativo desde ago/2026. Express é o adaptador com mais compatibilidade de bibliotecas (inclusive autenticação).
- **Alternativas**: NestJS 11 (suporte ativo encerrado); Fastify (incompatível com parte das integrações de autenticação).

## R3. Frontend
- **Decisão**: **Next.js 16** (App Router), React 19, renderização no servidor para as telas do painel, chamando a API pelo servidor do Next.js (Server Components e Route Handlers) com o cookie de sessão repassado. Formulários com React Hook Form + os mesmos schemas Zod. Sem regra de negócio no frontend.
- **Motivo**: escolha do responsável pelo produto; a linha 16 recebe correções de segurança.

## R4. Comunicação, domínio e segurança HTTP
- **Decisão**: frontend e API publicados **sob o mesmo domínio** atrás de um proxy reverso (nginx): `/` → Next.js, `/api` → NestJS. Sessão por cookie `HttpOnly`, `Secure`, `SameSite=Lax`; proteção CSRF para métodos que alteram dados; cabeçalhos de segurança (helmet); limite de requisições no login.
- **Motivo**: mesmo domínio dispensa CORS e permite cookie seguro; token no `localStorage` seria exposto a XSS.
- **Alternativas**: JWT no navegador (revogação difícil — FR-035 exige encerrar sessões ao desativar conta).

## R5. Banco de dados e ORM (MySQL agora, PostgreSQL depois)
- **Decisão**: **Prisma ORM 7** com `provider = "mysql"` (MySQL 8.4 LTS) e migrações versionadas. Migrar para PostgreSQL = trocar o provider, regenerar a migração inicial a partir do schema e mover os dados com script de cópia (ver R6).
- **Motivo**: o mesmo schema Prisma gera o cliente e as migrações para os dois bancos; o NestJS tem integração consolidada com Prisma.
- **Alternativas**: Drizzle (escolhido antes, mas o schema é escrito por dialeto — `mysql-core` × `pg-core` —, o que obrigaria reescrever todas as tabelas na migração); TypeORM (manutenção mais irregular e mais armadilhas em transações).

## R6. Regras de portabilidade MySQL ↔ PostgreSQL
1. Só tipos com mapeamento nos dois bancos: `String`, `Int`, `Boolean`, `DateTime` (UTC), `Bytes`, `Json`, enums do Prisma, UUID v7 gerado pela aplicação (CHAR(36) no MySQL, `uuid` no PostgreSQL).
2. **Nada de colunas geradas, índices parciais, triggers ou funções** específicas. A regra "uma autorização vigente por pessoa" usa uma tabela de reserva de vaga com chave primária em `pessoa_id` (`ocupacao_vigente`), válida nos dois bancos (data-model, seção 4).
3. `CHECK` só em SQL padrão, em migrações próprias; arquivo `db/portabilidade.md` lista cada um com a versão para PostgreSQL.
4. Travas: `SELECT … FOR UPDATE` dentro de transação interativa do Prisma (sintaxe igual nos dois).
5. Busca por nome sem acento: no MySQL pela collation `utf8mb4_0900_ai_ci`; no PostgreSQL por `unaccent` + índice. Isolado num repositório de busca com uma implementação por banco.
6. E-mails e usuários guardados já normalizados (minúsculas), sem depender de collation.
7. **Os testes de integração rodam contra MySQL e PostgreSQL** (Testcontainers, matriz no CI) desde o primeiro dia.

## R7. Autenticação da equipe (usuário e senha)
- **Decisão**: **Better Auth** montado na API NestJS, com o plugin `username` (login por nome de usuário) e o adaptador Prisma. Regras: senha mínima de 12 caracteres, verificação contra senhas vazadas (plugin de senhas comprometidas) quando a rede do datacenter permitir, bloqueio de 15 min após 5 tentativas, senha provisória com troca obrigatória, sessão no banco com expiração por 8 h de inatividade. Verificação em duas etapas fora do escopo por decisão do responsável pelo produto (pode ser acrescentada depois com o plugin `twoFactor`).
- **Motivo**: usuário e senha sem LDAP (decisão do produto); a constituição proíbe hash e sessão próprios — o Better Auth cuida de ambos (hash forte, sessões revogáveis) e já atende o login por CPF + código por e-mail que o README prevê para usuários externos (features 002 e 008).
- **Risco**: a integração com NestJS é mantida pela comunidade. **Mitigação**: o Better Auth é montado pelo handler Node oficial num controlador próprio; a integração comunitária é só conveniência e pode ser removida.
- **Alternativas**: Passport + argon2 + tabela de sessões própria (mais código de segurança escrito pela equipe).

## R8. Aceite eletrônico presencial (terminal interno)
- **Decisão**: rota "modo terminal" no frontend. A pessoa lê o Regimento e o Termo vigentes e confirma com **código de 6 dígitos enviado ao e-mail dela** (10 min, 5 tentativas). A API grava versões, hash do texto exibido, data e hora, IP do terminal e o servidor que conduziu.
- **Motivo**: prova de que foi a própria pessoa que aceitou, sem exigir conta externa nesta feature.

## R9. Proteção de dados pessoais
- **Decisão**: criptografia de campo (AES-256-GCM) para CPF, data de nascimento e telefone; CPF também como HMAC-SHA-256 (índice cego) para unicidade e busca exata; dígitos do meio guardados à parte para a máscara. Fotos e termos num volume de arquivos criptografado atrás do adaptador `ArmazenamentoArquivos`. Chaves em segredos do orquestrador. Criptografia de campo funciona igual em MySQL e PostgreSQL (é feita na API).
- **Motivo**: README exige criptografia em repouso; constituição proíbe CPF exposto.

## R10. Situação de acesso calculada
- **Decisão**: guardar só fatos; a situação é calculada na API por uma função pura `calcularSituacao(fatos, hoje, fuso)` (ordem de avaliação no `data-model.md`, seção 7).
- **Motivo**: mudanças por data valem na hora certa sem depender de rotina; regra testável antes da implementação.

## R11. Rotinas agendadas
- **Decisão**: contêiner `worker` que sobe a mesma base do NestJS como aplicação sem HTTP, com `@nestjs/schedule`: marcar autorizações vencidas, avisar autorizações a vencer, aplicar retenção, limpar códigos e prévias.
- **Motivo**: retenção é obrigação legal; separar do contêiner da API evita execuções duplicadas quando houver mais de uma réplica.

## R12. Dias úteis
- **Decisão**: tabela `feriado` mantida pelo Administrador; função `somarDiasUteis(data, n)` na API (prazo de recurso, FR-030).

## R13. Interface
- **Decisão**: Design System PMM v1.5.0 (CSS e JS oficiais, constituição IX) com componentes React finos que emitem as classes `mn-*` no `apps/web`; sem outra biblioteca de UI.

## R14. Testes
- **Decisão**: API: Jest ou Vitest conforme o padrão do NestJS 12 (Vitest, segundo o roadmap da v12) para unitários; testes de integração com Testcontainers em **MySQL e PostgreSQL**; testes de contrato da API com Supertest. Frontend: Vitest + Testing Library; ponta a ponta com Playwright + axe-core.
- **Motivo**: princípio III e portabilidade (R6).

## R15. Importação, e-mail e observabilidade
- Importação: `papaparse` na API, validação por linha com os schemas do `contratos`, prévia com validade de 24 h, gravação linha a linha.
- E-mail: módulo `notificacoes` com interface `CanalNotificacao`; SMTP da Prefeitura via `nodemailer`.
- Logs JSON com `pino` (`nestjs-pino`) sem dados pessoais; `/api/v1/saude` para o orquestrador.
