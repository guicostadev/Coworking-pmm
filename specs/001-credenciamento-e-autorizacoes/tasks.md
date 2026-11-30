# Tarefas: Credenciamento e autorizações de uso

**Entrada**: `specs/001-credenciamento-e-autorizacoes/` (plan.md, spec.md, research.md, data-model.md, contracts/api-rest.md, quickstart.md, analyze.md)
**Constituição**: v3.2.0 | **Spec**: aprovada em 2026-11-27, em implementação | **Atualizado em**: 2026-11-30 (todas as telas e E2E entregues; T113 e T115 concluídas; restam T117 e T118, além da US7 adiada)

**Formato**: `- [ ] T### [P] [US#] Descrição com caminho do arquivo`
- `[P]`: pode rodar em paralelo (arquivos diferentes, sem dependência pendente).
- `[US#]`: story à qual a tarefa pertence (setup, fundação e polimento não têm).
- `[FR-###]`: requisito coberto. Testes citam o cenário de aceite (ex.: `US3-c2` = cenário 2 da US3).
- Caminhos: `apps/api/`, `apps/web/`, `packages/contratos/`, `docker/`, `db/`.
- IDs nunca são reaproveitados. As tarefas T119–T129 foram criadas depois das T001–T118 e aparecem dentro da fase a que pertencem.
- ⏸ = adiada por decisão do responsável pelo produto (2026-11-28); não executar nesta entrega.

**Regras desta lista**
- Testes de cada story são escritos primeiro e devem falhar antes da implementação (constituição, III).
- Todo teste de integração roda em MySQL **e** PostgreSQL (research R6).
- Toda tarefa que grava dado chama a auditoria na mesma transação (FR-039).
- Nenhum CPF, nascimento, telefone ou senha em logs, URLs ou mensagens (constituição, V).

---

> **MVP (decisão de 2026-11-30):** fecha com as US1–US6. Ficam para um desenvolvimento futuro, sem mudar numeração: **US7** (importação de CSV, T098–T103), **US8** (dados pessoais e retenção, T104–T111) e a tela de log de auditoria (parte da T097). O código já entregue permanece, mas as telas ficam escondidas (`MVP`, padrão ligado; `MVP=0` as libera) e a rotina diária de retenção só roda com `RETENCAO_ATIVA=1`. A definição de pronto do MVP é a das US1–US6 mais a T117/T118.

## Fase 1 — Setup

- [x] T001 Criar monorepo pnpm com `apps/web`, `apps/api`, `packages/contratos`, TypeScript `strict`, ESLint, Prettier e scripts raiz (`build`, `lint`, `typecheck`, `test`). Fixar versões nos `package.json`.
- [x] T002 [P] Criar `apps/api` com NestJS 12 (Express), prefixo `/api/v1`, `@nestjs/swagger` (só em homologação), `helmet`, `nestjs-pino` sem dados pessoais e rota `/api/v1/saude`.
- [x] T003 [P] Criar `apps/web` com Next.js 16 (App Router), React 19, React Hook Form e o CSS do Design System PMM (tema claro e escuro; reaplicado na v1.5.0 pela T130) em `apps/web/src/ui/ds-pmm/`.
- [x] T004 [P] Criar `packages/contratos` com Zod, estrutura para schemas, tipos, enum de permissões e códigos de erro; configurar consumo pelos dois apps.
- [x] T005 [P] Criar `docker/` com Dockerfiles de `web`, `api` e `worker`, nginx (`/` → web, `/api` → api) e `docker-compose.yml` com `mysql`, `postgres` (perfil de teste) e `mailpit`.
- [x] T006 [P] Configurar Vitest (api e web), Supertest, Testcontainers com matriz MySQL e PostgreSQL, Playwright + axe-core e utilitário de data simulada `APP_HOJE` (só homologação).
- [x] T007 Configurar CI: lint, typecheck, testes unitários, integração nos dois bancos e ponta a ponta; bloquear merge se qualquer um falhar.
- [x] T008 [P] Criar `db/portabilidade.md` com a lista (inicialmente vazia) de SQL específico e equivalente no PostgreSQL; teste de CI que falha se uma migração usar coluna gerada, índice parcial, trigger ou função.

## Fase 2 — Fundação *(bloqueia todas as stories)*

### Testes (escrever primeiro)
- [x] T009 [P] Teste unitário `somarDiasUteis` com feriados municipais, fim de semana e prazo de 10 dias úteis em `apps/api/test/unit/dias-uteis.spec.ts` [FR-030]
- [x] T010 [P] Teste unitário de criptografia de campo e HMAC de CPF (cifra e decifra, índice cego estável, máscara `***.456.789-**`) em `apps/api/test/unit/cripto.spec.ts` [FR-014]
- [x] T011 [P] Teste unitário de validação de CPF e CNPJ em `packages/contratos/test/documentos.spec.ts` [FR-010]
- [x] T012 [P] Teste de integração do guard de permissões: perfil sem permissão recebe 403 em 100% dos endpoints marcados (varredura automática da lista de rotas) em `apps/api/test/integracao/permissoes.spec.ts` [SC-008]
- [x] T013 [P] Teste de integração de login: usuário e senha, senha provisória força troca, bloqueio de 15 min após 5 erros, senha < 12 caracteres recusada, desativar conta derruba sessões em `apps/api/test/integracao/auth.spec.ts` [FR-033, FR-035]
- [x] T014 [P] Teste de integração da auditoria: gravação na mesma transação (rollback não deixa registro), sem CPF em claro em `antes`/`depois`, tabela só aceita INSERT e SELECT para o usuário da API em `apps/api/test/integracao/auditoria.spec.ts` [FR-039]

### Implementação
- [x] T015 `apps/api/prisma/schema.prisma` e primeira migração: tabelas transversais (`servidor`, `perfil`, `perfil_permissao`, `servidor_perfil`, tabelas do Better Auth, `registro_auditoria`, `arquivo`, `feriado`, `codigo_confirmacao`, `regra_retencao`) conforme `data-model.md`. Executar nos dois bancos.
- [x] T016 [P] `packages/contratos`: enum de permissões (lista do `data-model.md`, seção 5, sem `exige_2fa`), códigos de erro, schemas de paginação e de erro padrão.
- [x] T017 [P] `apps/api/src/comum/cripto/`: AES-256-GCM, HMAC-SHA-256, chaves por variável de ambiente; testes T010 passando.
- [x] T018 [P] `apps/api/src/comum/calendario/`: `somarDiasUteis` e consulta de feriados; testes T009 passando.
- [x] T019 [P] `packages/contratos/src/documentos.ts`: validadores de CPF e CNPJ; testes T011 passando.
- [x] T020 `apps/api/src/modulos/auth/`: Better Auth montado por controlador próprio com plugin `username`, adaptador Prisma, política de senha, bloqueio, troca obrigatória, sessão com expiração de 8 h de inatividade, `GET /eu`; testes T013 passando [FR-033].
- [x] T021 `apps/api/src/comum/permissoes/`: decorador `@Permissao()`, guard, carga das permissões efetivas por servidor; testes T012 passando.
- [x] T022 `apps/api/src/comum/auditoria/`: serviço de auditoria (`emTransacao`, `registrar`, `sanitizar`) dentro da transação do Prisma; `scripts/gerar-grants.mjs` para o usuário da API sem UPDATE/DELETE no log; GRANT restrito à tabela; testes T014 passando [FR-039].
- [x] T023 [P] `apps/api/src/comum/erros/`: filtro de exceções no formato `{ erro: { codigo, mensagem, campos } }`, mensagens pt-BR sem dados pessoais; proteção CSRF e limite de tentativas no login.
- [x] T024 [P] `apps/api/src/comum/arquivos/`: adaptador `ArmazenamentoArquivos` em volume criptografado, validação de tipo e tamanho (JPEG/PNG ≤ 5 MB).
- [x] T025 [P] `apps/api/src/comum/notificacoes/`: interface `CanalNotificacao` e canal e-mail (`nodemailer`, Mailpit em homologação).
- [x] T026 `apps/api/src/worker.ts` e `docker/worker`: aplicação NestJS sem HTTP com `@nestjs/schedule` e registro das rotinas (vazio por enquanto).
- [x] T027 `apps/api/src/seed.ts` e `src/seed/` (`pnpm db:seed` após o build): perfis padrão (Administrador, Autorizador, Atendimento, Recepção) com suas permissões, regras de retenção do README (marcadas "a validar com o DPO") e quatro servidores fictícios de homologação (Ana, Rafael, Carla e Bruno). *O Regimento vigente, o Termo de exemplo, o horário e os espaços **não** entram aqui: dependem de tabelas da US1 e são semeados na T042.*
- [x] T028 `apps/web`: layout do painel, tela `/entrar`, `/trocar-senha`, cliente HTTP tipado (`src/api-cliente/`) com cookie e CSRF, menu filtrado por `GET /eu`, tratamento padrão de erros.
- [x] T029 [P] Teste ponta a ponta de login e troca de senha provisória com axe-core em `apps/web/e2e/auth.spec.ts`.

**Checkpoint**: servidor entra com usuário e senha, permissões e auditoria funcionam, os dois bancos migram.

---

## Fase 2A — Ajustes pós-análise *(corrigem a Fase 2 já entregue; a T119 é pré-requisito da US2, a US1 pode começar já)*

- [x] T119 Permissões (analyze A3): em `packages/contratos` e no seed (`src/seed/`), acrescentar `ver_ficha_completa` e dar `cadastrar_pessoas` e `ver_ficha_completa` ao Administrador, `ver_ficha_completa` ao Autorizador e ao Atendimento; Recepção não recebe `ver_ficha_completa`. Entregue na PR #2 (testes em `packages/contratos/test/permissoes.spec.ts`; o seed usa `PERMISSOES_PERFIL_PADRAO`). O teste de 403 da Recepção na ficha completa entra com a T053 [FR-013, FR-034; SC-008]
- [x] T120 Autenticação (analyze M3, B5): **conferido, sem mudança de código.** Não existe tabela de segundo fator; o bloqueio por tentativas já está só em `servidor` (`tentativas_falhas`, `bloqueado_ate`), gerido pelo controlador de login, com testes (T013). O `data-model.md` §5 foi corrigido para refletir isso [FR-033]
- [x] T130 Design System (constituição IX, v3.1.0): reaplicar o **Design System PMM v1.5.0** em `apps/web` com o pacote oficial (`bundle.css`, `bundle.js`, tokens gerados de `tokens.json`, fontes Inter e logotipos, instalados pela skill `maringa-design-system`) em `apps/web/src/ui/ds-pmm/`; migrar login, troca de senha e moldura do painel para `mn-*` (app shell com `mn-sidebar`, ícones `mn-icon`, tema claro e escuro); remover os tokens provisórios; `suppressHydrationWarning` no `<html>` e script via `next/script`. **Bloqueia T040, T041 e T035** (e toda tela nova). **Feito** com o pacote publicado no artefato "Design System PMM" (v1.5.0, SHA-256 conferido): CSS, JS, tokens e fontes Inter. Não incluídos (não estavam no artefato): logotipos e a folha de ícones `mn-icon` — o menu usa texto e o botão do menu usa "☰" até serem trazidos; fonte Made Tommy cai em Plus Jakarta Sans/Inter. Alternância de tema ainda sem controle na interface. _Controle de tema escuro entregue na PR #37 (botão na barra do painel, escolha guardada). Seguem pendentes os logotipos e a folha de ícones `mn-icon`, que dependem do pacote oficial do DS._
- [x] T131 Arquitetura (constituição VII, v3.2.0): adequar a API existente a **MVC + Repository + Service**: criar `*.repository.ts` e `*.view.ts` em `coworking`, `editais` e `auth` (`servidores-conta`, `seed` e `comum/arquivos`/`comum/auditoria` mantêm o acesso ao banco só em repository ou em `comum/prisma/`), tirar o Prisma dos services e dos controllers, controllers devolvendo só views; regra de lint `no-restricted-imports` para o cliente do ORM fora de `*.repository.ts`, `comum/prisma/` e `seed/` (e teste que a prova); documentar o padrão com um módulo de referência. Os testes existentes continuam passando sem alteração de comportamento (123 no PostgreSQL local, com o teste da regra em `apps/api/test/unit/arquitetura-mvc-rs.spec.ts`). Entregue na PR #9: `coworking`, `editais`, `auth` (`servidores.repository`, `servidores.service`, `login.service`), `comum/arquivos` e `comum/auditoria` com repository; `coworking.view` e `editais.view`. **Pré-requisito da US2 (T049 em diante).**
- [x] T132 Correção (achada no CI do PR #12, já presente na `main`): o job "Ponta a ponta e acessibilidade" falha com `ReferenceError: Cannot access 'OrganizacoesService' before initialization` ao subir a API compilada. A dependência circular `OrganizacoesService` ↔ `AutorizacoesService` (resolvida com `forwardRef`) estoura na ordem de carga dos módulos fora dos testes de integração. Desfazer o ciclo (por exemplo, evento ou serviço de apoio que o desligamento de vínculo chama sem importar `AutorizacoesService`) e deixar o E2E verde. _Entregue no PR #13 (2026-11-29): `AutorizacoesRepository` lê organização e vínculo; dependência só de organizações para autorizações, sem `forwardRef`; CI verde, inclusive o E2E._

**Checkpoint 2A**: permissões e documentação de autenticação coerentes com o código.

---

## Fase 3 — US1: Funcionamento, edital e modalidades (P1) 🎯 MVP
**Objetivo**: configurar horário, espaços, feriados, programa, edital, modalidades e ações.
**Teste independente**: cadastrar edital de 40 vagas com duas modalidades e vê-las ao emitir autorização.

### Testes (escrever primeiro; devem falhar)
- [x] T030 [P] [US1] Unitário: turnos sem sobreposição, `fim > inicio`, carga horária cabe nos turnos dentro do funcionamento (`US1-c4`) em `apps/api/test/unit/funcionamento.spec.ts` [FR-002, FR-005]
- [x] T031 [P] [US1] Integração: horário padrão do README, exceção de 24/12 só nesse dia, mudança de horário com data de início (`US1-c1`, `US1-c2`) em `apps/api/test/integracao/funcionamento.spec.ts` [FR-002]
- [x] T032 [P] [US1] Integração: edital, modalidade "Residente 3x", soma de vagas das modalidades ≤ vagas do edital, recusa de modalidade incompatível (`US1-c3`, `US1-c4`) em `apps/api/test/integracao/editais.spec.ts` [FR-004 a FR-006]
- [x] T033 [P] [US1] Integração: ação de instituição com período, horários e vagas; recusa se a organização não for instituição ou se o horário estiver fora do funcionamento (`US1-c5`; a instituição é criada por fixture de teste, pois o cadastro é da US2) em `apps/api/test/integracao/acoes.spec.ts` [FR-004A]
- [x] T034 [P] [US1] Integração: versões do Regimento e do Termo, uma vigente por vez, `texto_hash` em `apps/api/test/integracao/documentos-normativos.spec.ts` [FR-007]
- [x] T035 [P] [US1] *(depende da T130, T040 e T041)* E2E Playwright do fluxo de Ana (quickstart US1) + axe-core em `apps/web/e2e/us1-configuracao.spec.ts`. _Escrito sem execução local (sem Prisma/banco/navegador no ambiente de trabalho): vale o resultado do job "Ponta a ponta e acessibilidade" da CI. Cobre horário do README, exceção, programa, edital de 40 vagas, modalidade "Residente 3x", recusa de 60 h só na manhã e ação do curso; a instituição entra por API (cadastro pela tela é a T054)._

### Implementação
- [x] T036 [US1] Migração e schema: `configuracao_funcionamento`, `turno`, `excecao_data`, `espaco_trabalho`, `programa`, `edital`, `modalidade`, `modalidade_turno`, `acao`, `acao_horario`, `documento_normativo` e também `organizacao` (necessária à FK de `acao`; a US2 só acrescenta `vinculo_organizacao` e os serviços) (CHECKs em SQL padrão, registrados em `db/portabilidade.md`).
- [x] T037 [P] [US1] `packages/contratos`: schemas Zod de funcionamento, exceção, espaço, feriado, programa, edital, modalidade, ação e documento.
- [x] T038 [US1] `apps/api/src/modulos/coworking/`: funcionamento vigente por data, exceções, espaços, feriados (endpoints da seção A) [FR-002, FR-003].
- [x] T039 [US1] `apps/api/src/modulos/editais/`: programas, editais, modalidades, ações e documentos normativos (seção B), com validação de compatibilidade da carga horária [FR-004 a FR-007].
- [x] T040 [P] [US1] *(depende da T130)* `apps/web`: telas `/coworking/*` (funcionamento, exceções, espaços, feriados). _Entregue: `/coworking/funcionamento` (horário em vigor por data, novo horário, exceção), `/espacos`, `/feriados`; item "Coworking" no menu com `configurar_coworking`; testes de tela em `apps/web/test/coworking.spec.tsx`. E2E fica na T035._
- [x] T041 [P] [US1] *(depende da T130)* `apps/web`: telas `/editais/*` (programas, editais, modalidades, ações, documentos normativos). _Entregue: `/editais/lista` (+ detalhe com edição e modalidades), `/programas`, `/acoes` (só instituições; turnos do funcionamento), `/documentos` (vigentes e nova versão); item "Editais e ações" no menu com `gerir_editais_acoes`; testes em `apps/web/test/editais.spec.tsx`. Documento normativo vai por texto no formulário (JSON), sem envio de arquivo. E2E na T035._
- [x] T042 [US1] Seed de homologação: horário padrão (README), 20 espaços de exemplo, **Regimento vigente (Decreto nº 1846/2026) e um Termo de exemplo** (`documento_normativo`, com `texto_hash`), como o quickstart pressupõe; conferir testes T030–T035. *(Inclui o que antes constava na T027.)*

**Checkpoint**: US1 funciona e é testável sozinha.

---

## Fase 4 — US2: Pessoas e organizações (P1)
**Objetivo**: cadastrar e buscar pessoas e organizações; organização não é usuária.
**Teste independente**: cadastrar startup com responsável e achá-la pelo CNPJ; cadastrar pessoa e achá-la pelo e-mail.

### Testes (escrever primeiro; devem falhar)
- [x] T043 [P] [US2] Integração: cadastro de pessoa com foto → situação "Sem autorização"; CPF inválido, CPF e e-mail duplicados com `pessoaId` (`US2-c1`, `US2-c2`) em `apps/api/test/integracao/pessoas.spec.ts` [FR-008, FR-010]
- [x] T044 [P] [US2] Integração: menor de 18 anos fica "Aguardando termo do responsável"; termo registrado libera a indicação (`US2-c3`) em `apps/api/test/integracao/menores.spec.ts` [FR-011]
- [x] T045 [P] [US2] Integração: organização com responsável; não aparece em busca de acesso; vínculo e desligamento (`US2-c4`) em `apps/api/test/integracao/organizacoes.spec.ts` [FR-009]
- [x] T046 [P] [US2] Integração: busca por nome, CPF (via `POST`), CNPJ, e-mail e projeto; resposta nunca traz CPF completo; busca sem acento; < 1 s com 5.000 pessoas (`SC-007`) em `apps/api/test/integracao/busca.spec.ts` [FR-012, FR-014]
- [x] T047 [P] [US2] Integração: alerta de histórico (descredenciada ou revogada) sem bloqueio (`US2-c5`) em `apps/api/test/integracao/alerta-historico.spec.ts` [FR-015] _(feita na US5, para pessoa: `alertaHistorico` na ficha, na busca e na resposta da indicação; o alerta equivalente na ficha da organização entra com a tela correspondente)_
- [x] T048 [P] [US2] E2E Playwright do fluxo de Carla (quickstart US2) + axe-core em `apps/web/e2e/us2-pessoas.spec.ts`. _Cobre pessoa adulta com foto ("Sem autorização", CPF mascarado), CPF repetido ("Abrir cadastro existente"), menor com termo e startup com responsável. O passo "tentar indicar a menor → bloqueio" depende da tela de indicação (T070) e fica para o E2E da US3; o bloqueio da API já tem teste de integração (T044)._

### Implementação
- [x] T049 [US2] Migração e schema: `pessoa`, `termo_responsavel`, `vinculo_organizacao` (a tabela `organizacao` já foi criada na T036).
- [x] T050 [P] [US2] `packages/contratos`: schemas de pessoa, organização, vínculo, termo e busca.
- [x] T051 [US2] `apps/api/src/modulos/pessoas/` (MVC+RS: controller, view, service e repository): cadastro com campos cifrados, `cpf_hmac`, `cpf_meio`, `e_menor_ate`, foto, termo do responsável, vínculos [FR-008 a FR-011].
- [x] T052 [US2] `apps/api/src/modulos/pessoas/busca.repository.ts`: repositório de busca com uma implementação por banco (collation no MySQL, `unaccent` no PostgreSQL), `POST /pessoas/busca` para CPF; resposta com `situacaoAcesso` mínima (cálculo completo na US3) [FR-012, FR-014]. _Desvio: sem implementação por banco; a busca usa a coluna normalizada `texto_busca` (sem acento, minúscula) em `pessoas.repository.ts`, igual nos dois bancos._
- [x] T053 [US2] Ficha completa auditada (permissão `ver_ficha_completa`, ação de auditoria `pessoa.ver_ficha_completa`) para pessoas e organizações, e alerta de histórico; teste: Recepção recebe 403 ao pedir a ficha completa [FR-013, FR-015, FR-039; SC-008].
- [x] T054 [P] [US2] `apps/web`: telas `/pessoas/*` e `/organizacoes/*` (listas com CPF mascarado, ficha, cadastro, termo do responsável). _Entregue: `/pessoas` (busca por nome/e-mail/projeto; CPF vai por `POST /pessoas/busca`, nunca na URL; filtros de perfil e acesso), `/pessoas/nova` (multipart com foto; CPF repetido oferece "Abrir cadastro existente"), `/pessoas/[id]` (foto, situação, histórico, ficha completa auditada só com `ver_ficha_completa`, termo do responsável de menor), `/organizacoes` (lista, busca, cadastro) e `/organizacoes/[id]` (vínculos, vincular e desligar). `chamarApi` aceita `FormData`; `EuContexto` leva as permissões às telas. Testes em `apps/web/test/pessoas.spec.tsx`. E2E na T048._

**Checkpoint**: US2 funciona e é testável sozinha.

---

## Fase 5 — US3: Autorização, aprovação e aceite (P1)
**Objetivo**: emitir autorização, aprovar pessoas, registrar aceite (terminal ou SEI) e consultar situação na recepção.
**Teste independente**: autorização de startup, duas pessoas, uma aprovada com aceite → "Acesso liberado"; a recusada → "Sem acesso".

### Testes (escrever primeiro; devem falhar)
- [x] T055 [P] [US3] Unitário `calcularSituacao`: um teste por passo da ordem de avaliação (9 passos, todos implementados desde a US3) mais suspensão, advertência e revisão; aceite de versão anterior não bloqueia e marca `aceiteAtualizar` (passo 6 revisado) em `apps/api/test/unit/situacao.spec.ts` [FR-021, FR-022; `SC-003`]
- [x] T056 [P] [US3] Integração: emitir autorização e indicar duas pessoas (`US3-c1`), aprovar e recusar com motivo (`US3-c2`) em `apps/api/test/integracao/indicacoes.spec.ts` [FR-016, FR-017]
- [x] T057 [P] [US3] Integração de concorrência: duas aprovações simultâneas na última vaga, só uma passa (`SELECT … FOR UPDATE`); sem vagas recusa (`US3-c7`) em `apps/api/test/integracao/vagas.spec.ts` [FR-018]
- [x] T058 [P] [US3] Integração: pessoa só em uma autorização vigente, garantido por `ocupacao_vigente` (`US3-c8`); transação concorrente não duplica; pessoa com autorização vencida pode ser indicada de novo em `apps/api/test/integracao/ocupacao-vigente.spec.ts` [FR-019]
- [x] T059 [P] [US3] Integração: aceite eletrônico com código por e-mail (10 min, 5 tentativas, `VERSAO_MUDOU`, menor com responsável) (`US3-c3`) em `apps/api/test/integracao/aceite-terminal.spec.ts` [FR-020] _Entregue (fatia B) no PR #12, 2026-11-29; integração verde em MySQL e PostgreSQL no CI._
- [x] T060 [P] [US3] Integração: aceite via SEI pendente e aprovado/recusado pelo gestor (`US3-c4`) em `apps/api/test/integracao/aceite-sei.spec.ts` [FR-020] _Entregue (fatia B) no PR #12, 2026-11-29; integração verde em MySQL e PostgreSQL no CI._
- [x] T061 [P] [US3] Integração: consulta de situação por nome ou CPF com foto, modalidade, turnos e vigência; todos os motivos de "Sem acesso", incluindo "aguardando início" e "aguardando aprovação do gestor"; campo `aceiteAtualizar` (`US3-c5`, `US3-c6`); < 300 ms em `apps/api/test/integracao/situacao-api.spec.ts` [FR-022; `SC-002`, `SC-004`, `SC-006`] _Fatia A: testes com aceite gravado direto; os endpoints de aceite chegam na T068._
- [x] T062 [P] [US3] Integração: ação de curso limita acesso aos dias, turnos e período (`US3-c9`) em `apps/api/test/integracao/autorizacao-acao.spec.ts` [FR-016]
- [x] T063 [P] [US3] E2E Playwright: Carla emite, Rafael aprova, aceite no modo terminal, Bruno consulta, + axe-core em `apps/web/e2e/us3-autorizacao.spec.ts`
- [x] T121 [P] [US3] Integração: edital encerrado e ação encerrada não aceitam nova autorização, e as ativas seguem até o término; idade mínima e `aceita_menores` do edital (`IDADE_ABAIXO_DO_MINIMO`, `MENOR_NAO_ACEITO_NO_EDITAL`); pessoa fora da organização titular (`PESSOA_NAO_VINCULADA_AO_TITULAR`) em `apps/api/test/integracao/regras-indicacao.spec.ts` [FR-006, FR-016, FR-017]
- [x] T122 [P] [US3] Integração: desligar a pessoa da organização titular retira a indicação e o acesso na data do desligamento; organização titular sem pessoa aprovada tem autorização mas ninguém com acesso em `apps/api/test/integracao/desligamento-organizacao.spec.ts` [FR-009, FR-017]
- [x] T123 [P] [US3] Integração: publicar nova versão do Regimento ou do Termo mantém "Acesso liberado" e passa a devolver `aceiteAtualizar = true`; novo aceite limpa o aviso em `apps/api/test/integracao/aceite-atualizar.spec.ts` [FR-020, FR-022] _O aviso também é testado em `situacao-api.spec.ts`; o fluxo com aceite pelo terminal foi entregue no PR #12 (CI verde nos dois bancos)._
- [x] T124 [P] [US3] Integração: contagem de vagas libera a vaga na retirada, na desistência, no fim da vigência (mesmo antes do `worker` rodar), no descredenciamento e na revogação; contagem usa `ocupa_vaga` e `fim >= hoje` em `apps/api/test/integracao/vagas-contagem.spec.ts` [FR-018] _Cobertos: fim da vigência sem worker, retirada (hoje e futura), `ocupa_vaga`, retirada por desligamento; desistência e substituição na US4 (`substituicao-desistencia.spec.ts`); descredenciamento e revogação na US5 (`decisoes-descredenciamento.spec.ts`, `decisoes-obrigatorios.spec.ts`), inclusive a vaga que some na data de efeito antes do worker._
- [x] T125 [P] [US3] Integração: filtros da busca por situação de acesso, edital, modalidade e perfil em `apps/api/test/integracao/busca-filtros.spec.ts` [FR-012]
- [x] T126 [P] [US3] Integração (propriedade): toda pessoa com `liberado = true` tem indicação aprovada pelo Autorizador e aceite válido com versão e data; nenhum menor liberado sem termo do responsável em `apps/api/test/integracao/garantias-acesso.spec.ts` [FR-011, FR-021, FR-022; `SC-004`, `SC-006`]

### Implementação
- [x] T064 [US3] Migração e schema: `autorizacao`, `indicacao` (com `ocupa_vaga` e `renovada_de_id`), `ocupacao_vigente`, `aceite`. _Sem `CHECK` no banco: a regra "titular único" e "modalidade ou ação" é validada na API e no schema Zod (não há `CHECK` a registrar em `db/portabilidade.md`)._
- [x] T065 [P] [US3] `packages/contratos`: schemas de autorização, indicação, decisão de indicação, aceite e situação de acesso (com `aceiteAtualizar`).
- [x] T066 [US3] `apps/api/src/modulos/autorizacoes/situacao.ts`: função pura `calcularSituacao` com **os 9 passos** (inclusive suspensão, revisão e `aceiteAtualizar`); testes T055 passando [FR-021, FR-022]. As tarefas T079 e T089 só alimentam a função com revisões, encerramentos e decisões.
- [x] T067 [US3] `apps/api/src/modulos/autorizacoes/`: emissão, indicação e decisão do Autorizador, com transação, trava de vagas, escrita em `ocupacao_vigente`, validações de edital (encerrado, idade mínima, menores) e de vínculo ao titular; desligamento de vínculo retira a indicação [FR-006, FR-009, FR-016 a FR-019]. _Entregue (fatia A): emissão, indicação, decisão com trava de vagas, `ocupacao_vigente` e retirada por desligamento. O aceite é da T068 (fatia B)._
- [x] T068 [US3] `apps/api/src/modulos/autorizacoes/aceite.service.ts`: início e confirmação do aceite eletrônico (código com hash, tentativas, `textoHash`, IP do terminal) e aceite via SEI com decisão do gestor [FR-020]. _Entregue (fatia B) no PR #12, 2026-11-29; integração verde em MySQL e PostgreSQL no CI._
- [x] T069 [US3] `apps/api/src/modulos/autorizacoes/situacao.controller.ts`: `GET /pessoas/:id/situacao` e `POST /situacao/por-cpf`; integrar na busca da US2 [FR-021, FR-022]. _Fatia A: `GET /pessoas/:id/situacao` e `POST /situacao/por-cpf` entregues. Fatia C: `situacaoAcesso` real (`codigo`, `rotulo`, `liberado`, `aceiteAtualizar`) em `GET /pessoas`, `POST /pessoas/busca` e `GET /pessoas/:id`, pela mesma função da consulta da recepção; Pessoas pede a situação pela classe abstrata `AcessoPessoas` (sem ciclo de módulos)._
- [x] T070 [P] [US3] `apps/web`: telas `/autorizacoes/*` (emissão, indicações, aprovação) e `/recepcao` (busca e situação com foto, aviso "aceite a atualizar") [FR-022]. _Também acrescentou `GET /autorizacoes` e `GET /autorizacoes/opcoes` (somente leitura, fora do contrato original) e rótulos de titular/vínculo no detalhe._ _Revisão de telas (2026-11-30, PR #37): faltava a tela do aceite via SEI (`POST /indicacoes/:id/aceite-sei` e `POST /aceites/:id/decisao`); entregue na ficha da autorização (registrar processo, aprovar ou recusar o aceite, novo registro após recusa), com E2E. Demais endpoints da API já tinham tela._
- [x] T071 [P] [US3] `apps/web`: rota `/terminal/aceite/[indicacaoId]` (leitura do Regimento e do Termo, código por e-mail, confirmação), **mobile-first**, com teste de viewport pequeno no Playwright (constituição VIII).
- [x] T072 [US3] Job `liberarOcupacoesVencidas` (00:05) no worker: remove linhas de `ocupacao_vigente` vencidas e zera `ocupa_vaga` das indicações dessas autorizações, preservando linhas transferidas na renovação; mais remoção prévia das linhas vencidas na transação de nova indicação [FR-018, FR-019, FR-023].
- [x] T127 [US3] Job `limparCodigosExpirados` (de hora em hora) no worker: apaga códigos de confirmação expirados (substitui a parte de códigos da T102, que foi adiada) [FR-020].

**Checkpoint**: US1 + US2 + US3 formam o MVP da feature (constituição, II). Demonstrar com o quickstart.

---

## Fase 6 — US4: Vigência, revisão, renovação e substituição (P2)
**Objetivo**: acompanhar vencimentos, revisar modalidade, renovar, substituir pessoas e registrar desistência.
**Teste independente**: autorização vence e encerra sozinha; renovação bloqueada quando o edital exige PJ.

### Testes (escrever primeiro; devem falhar)
- [x] T073 [P] [US4] Integração: encerramento por data no fuso `America/Sao_Paulo` (`US4-c1`) e lista de autorizações que terminam em 30 dias (`US4-c2`) em `apps/api/test/integracao/vigencia.spec.ts` [FR-023]
- [x] T074 [P] [US4] Integração: revisão de modalidade com data de efeito e histórico das duas (`US4-c3`) em `apps/api/test/integracao/revisao-modalidade.spec.ts` [FR-024]
- [x] T075 [P] [US4] Integração: renovação respeitando o edital, bloqueio por exigência de PJ (`US4-c4`); renovar autorização já renovada recusa (`AUTORIZACAO_JA_RENOVADA`) em `apps/api/test/integracao/renovacao.spec.ts` [FR-025]
- [x] T076 [P] [US4] Integração: substituição (sai na data, entra "Aguardando aprovação") (`US4-c5`) e desistência liberando vagas (`US4-c6`) em `apps/api/test/integracao/substituicao-desistencia.spec.ts` [FR-026, FR-027]
- [x] T077 [P] [US4] E2E Playwright do fluxo de Rafael (quickstart US4) em `apps/web/e2e/us4-vigencia.spec.ts`
- [x] T128 [P] [US4] Integração: renovação antecipada (`US4-c7`) cria a nova autorização a partir do dia seguinte ao fim, copia as indicações elegíveis, transfere `ocupacao_vigente` e a vaga na mesma transação (a pessoa nunca fica sem linha nem com duas); acesso segue pela anterior até o fim e pela nova depois; falha no meio da transação reverte tudo; renovação com a modalidade lotada recusa (`SEM_VAGAS`) em `apps/api/test/integracao/renovacao-ocupacao.spec.ts` [FR-018, FR-019, FR-025]

### Implementação
- [x] T078 [US4] Migração e schema: `revisao_modalidade`; colunas de encerramento e renovação em `autorizacao`. _`encerrada_em`, `motivo_encerramento` e `renovada_de_id` já existiam desde a T064; a migração `20261202000000` acrescenta só `revisao_modalidade`._
- [x] T079 [US4] `apps/api/src/modulos/autorizacoes/`: revisão, renovação (nova autorização, cópia das indicações elegíveis, transferência atômica de `ocupacao_vigente` e de `ocupa_vaga`), substituição, desistência e `GET /autorizacoes/a-vencer` [FR-018, FR-019, FR-023 a FR-027]; alimentar `calcularSituacao` com revisões e encerramento. _Entregue: `mudancas.service.ts`; a modalidade em vigor numa data vem de `modalidade-vigente.ts` (função pura) e já aparece na consulta da recepção; descredenciadas e revogadas ficam fora da renovação quando a US5 chegar. Também corrigido `hojeIso()` para o fuso `America/Sao_Paulo` (antes UTC)._
- [x] T080 [US4] Job `avisarAVencer` (07:00) com e-mail ao Autorizador [FR-023]. _Avisa quando faltam 30, 15, 7 ou 1 dia, sem renovação nem encerramento. Acrescentado o job `aplicarRevisoesDeModalidade` (00:06), que leva a modalidade revisada à contagem de vagas._
- [x] T081 [P] [US4] `apps/web`: painel "A vencer em 30 dias" e ações de revisão, renovação, substituição e desistência na ficha da autorização. _Entregue: `/autorizacoes/a-vencer`, bloco de mudanças na ficha (revisão, renovação com busca de PJ, substituição, desistência) e `modalidadesDoEdital` no detalhe da autorização (acréscimo ao contrato, para quem não lê editais). O E2E (T077) não simula `APP_HOJE`: usa autorização que termina em 10 dias; o encerramento por data fica na integração (T073)._

**Checkpoint**: US4 funciona e é testável sozinha.

---

## Fase 7 — US5: Decisões administrativas (P2)
**Objetivo**: registrar advertência, suspensão, descredenciamento, recurso e revogação com efeito imediato no acesso.
**Teste independente**: suspensão de 10 dias bloqueia no período e libera no dia seguinte.

### Testes (escrever primeiro; devem falhar)
- [x] T082 [P] [US5] Integração: advertência não muda o acesso (`US5-c1`); suspensão de 10 dias, de 5 a 30 (`US5-c2`, `US5-c3`); suspensão que passa do fim da vigência não a prorroga em `apps/api/test/integracao/decisoes-suspensao.spec.ts` [FR-028, FR-029]
- [x] T083 [P] [US5] Integração: descredenciamento libera vaga e `ocupacao_vigente`, mostra prazo de recurso em dias úteis (`US5-c4`); recurso provido restaura a situação (`US5-c5`); recurso fora do prazo avisa e registra em `apps/api/test/integracao/decisoes-descredenciamento.spec.ts` [FR-030]
- [x] T084 [P] [US5] Integração: revogação por interesse público (`US5-c6`); decisão sem processo SEI, autoridade, data ou fundamentação não salva (`US5-c7`; `SC-005`) em `apps/api/test/integracao/decisoes-obrigatorios.spec.ts` [FR-031, FR-032]
- [x] T085 [P] [US5] E2E Playwright do fluxo de Ana (quickstart US5) em `apps/web/e2e/us5-decisoes.spec.ts`

### Implementação
- [x] T086 [US5] Migração e schema: `decisao_administrativa` com `CHECK` da suspensão (5–30).
- [x] T087 [P] [US5] `packages/contratos`: schemas de decisão, recurso e resultado.
- [x] T088 [US5] `apps/api/src/modulos/decisoes/`: registro de decisões, recursos e resultados; efeitos em `ocupacao_vigente` e `ocupa_vaga` na mesma transação; sem nenhuma aplicação automática [FR-028 a FR-032].
- [x] T089 [US5] Alimentar `calcularSituacao` com as decisões (passos 3, 4 e 8) e a busca da recepção com os novos motivos; confirmar T055 e T061 [FR-021, FR-022].
- [x] T090 [P] [US5] `apps/web`: telas `/decisoes` e formulários na ficha da pessoa e da autorização. _Entregue: `/decisoes` (escolha da pessoa, histórico, registro dos quatro tipos, recurso e julgamento). Sem links nas fichas por ora; o E2E (T085) não avança `APP_HOJE`, então o retorno do acesso no 11º dia fica na integração (T082)._

**Checkpoint**: US5 funciona e é testável sozinha.

---

## Fase 8 — US6: Equipe e perfis (P2)
**Objetivo**: criar contas de servidores e perfis configuráveis por matriz de permissões.
**Teste independente**: Atendimento cadastra e emite, mas não aprova nem registra decisão.

### Testes (escrever primeiro; devem falhar)
- [x] T091 [P] [US6] Integração: criar conta gera senha provisória por e-mail e troca obrigatória (`US6-c1`); Atendimento sem permissão de aprovar e decidir (`US6-c2`); Recepção só consulta (`US6-c3`) em `apps/api/test/integracao/equipe.spec.ts` [FR-033, FR-034, FR-035]
- [x] T092 [P] [US6] Integração: desativar encerra sessões e recusa novos logins (`US6-c4`); último Administrador e último Autorizador não saem (`US6-c5`); concorrência na checagem em `apps/api/test/integracao/ultimo-admin.spec.ts` [FR-035, FR-036]
- [x] T093 [P] [US6] Integração: criar perfil "Auditoria" só com `ver_log_auditoria`; Administrador nunca perde `gerir_perfis`; criação registrada no log (`US6-c6`) em `apps/api/test/integracao/perfis.spec.ts` [FR-034, FR-039]
- [x] T094 [P] [US6] E2E Playwright do fluxo de Ana (quickstart US6) em `apps/web/e2e/us6-equipe.spec.ts`
- [x] T129 [P] [US6] Integração: redefinição de senha por link enviado ao e-mail (`US6-c7`): link expira, uso único, senha fraca recusada, sessões anteriores encerradas em `apps/api/test/integracao/reset-senha.spec.ts` [FR-033]

### Implementação
- [x] T095 [US6] `apps/api/src/modulos/equipe/`: servidores (criar, desativar, reativar, redefinir senha, perfis) e perfis com matriz de permissões; regra dos últimos administradores na transação [FR-033 a FR-036].
- [x] T096 [US6] `apps/api/src/modulos/auditoria/`: endpoint `GET /auditoria` com filtros e paginação [FR-039].
- [x] T097 [P] [US6] _(a tela `/auditoria` é pós-MVP: fica escondida com `MVP` ligado)_ `apps/web`: telas `/equipe/*` (servidores, perfis, matriz de permissões) e visualização do log de auditoria. _Entregue: `/equipe`, `/equipe/novo`, `/equipe/perfis` (matriz de permissões com rótulos em português) e `/auditoria` (filtros e paginação). O E2E (T094) cobre os passos 1, 4 e 5 do quickstart; o bloqueio por 5 senhas erradas e a queda da sessão de conta desativada ficam na integração (T092)._

**Checkpoint**: US6 funciona e é testável sozinha.

---

## Fase 9 — US7: Importação de CSV (P3) ⏸ ADIADA
> **Adiada em 2026-11-28** por decisão do responsável pelo produto: será tratada no futuro. Não executar T098–T103 nesta entrega. Antes de retomar, esclarecer se o CSV traz a autorização de destino (analyze M6). Os testes e tarefas abaixo ficam preservados.

**Objetivo**: carga inicial de pessoas e organizações com pré-visualização.
**Teste independente**: 20 linhas (2 com erro) criam 18 e listam 2 com motivo.

### Testes (escrever primeiro; devem falhar)
- [ ] T098 ⏸ [P] [US7] Integração: prévia sem gravar (`US7-c1`); confirmação grava só as válidas, cada uma inteira ou nada (`US7-c2`); CPF existente marcado duplicado (`US7-c3`); lote expira em 24 h em `apps/api/test/integracao/importacao.spec.ts` [FR-037, FR-038]
- [ ] T099 ⏸ [P] [US7] E2E Playwright do fluxo de Ana (quickstart US7) em `apps/web/e2e/us7-importacao.spec.ts`

### Implementação
- [ ] T100 ⏸ [US7] Migração e schema: `importacao_lote`, `importacao_linha` (dados cifrados).
- [ ] T101 ⏸ [US7] `apps/api/src/modulos/importacao/`: modelo CSV, `papaparse`, validação por linha com os schemas do `contratos`, confirmação com transação por linha, relatório final; pessoas entram como "Aguardando aprovação" [FR-037, FR-038].
- [ ] T102 ⏸ [US7] Job de limpeza de lotes de importação vencidos (a limpeza de códigos expirados passou para a T127).
- [ ] T103 ⏸ [P] [US7] `apps/web`: tela `/importacao` (envio, prévia, confirmação, relatório).

---

## Fase 10 — US8: Dados pessoais, imagem e retenção (P3) ⏭ FORA DO MVP *(código entregue, telas escondidas por `MVP`; rotina de retenção desligada por `RETENCAO_ATIVA`; exige validação do DPO)*
**Objetivo**: autorização de imagem, exportação de dados e retenção automática.
**Teste independente**: registrar e revogar imagem; exportar dados; cadastro recusado eliminado após o prazo.

### Testes (escrever primeiro; devem falhar)
- [x] T104 [P] [US8] Integração: autorização de imagem registrada e revogada, lista "não autoriza imagem" (`US8-c1`) em `apps/api/test/integracao/imagem.spec.ts` [FR-040]
- [x] T105 [P] [US8] Integração: exportação legível por máquina vinculada a requisição e auditada (`US8-c2`) em `apps/api/test/integracao/exportacao.spec.ts` [FR-041]
- [x] T106 [P] [US8] Integração: retenção elimina dados e arquivos vencidos (cadastro recusado após 90 dias, menor sem termo após 30, foto) e registra `retencao.eliminar`; não elimina o que a lei manda reter; **não elimina `registro_auditoria`** (adiado) (`US8-c3`) em `apps/api/test/integracao/retencao.spec.ts` [FR-042]
- [x] T107 [P] [US8] E2E Playwright dos fluxos de Ana e Carla (quickstart US8) em `apps/web/e2e/us8-dados-pessoais.spec.ts`

### Implementação
- [x] T108 [US8] Migração e schema: `autorizacao_imagem`, `requisicao_dados`.
- [x] T109 [US8] `apps/api/src/modulos/lgpd/`: imagem, requisições, exportação em JSON, regras de retenção editáveis [FR-040 a FR-042].
- [x] T110 [US8] Job `aplicarRetencao` (02:00) no worker: anonimiza ou elimina dados e arquivos vencidos e grava no log; **ignora a regra `LOG_AUDITORIA`** (eliminação dos logs adiada) [FR-042].
- [x] T111 [P] [US8] `apps/web`: telas `/dados-pessoais/*` (imagem, requisições, exportação, regras de retenção). _Entregue: `/dados-pessoais` (imagem, requisições e exportação JSON baixada no navegador), `/dados-pessoais/sem-imagem` e `/dados-pessoais/retencao`. O E2E (T107) cobre os passos 1 e 2 do quickstart; a eliminação por retenção (passo 3) exige `APP_HOJE` e fica na integração (T106)._

**Checkpoint**: US8 funciona e é testável sozinha.

---

## Fase 11 — Polimento e transversais

- [x] T112 [P] Varredura de LGPD: nenhum CPF, nascimento, telefone ou senha em logs, URLs ou erros (`docker compose logs api web | grep -E "[0-9]{11}"` vazio); teste automatizado nos logs. _Teste `varredura-lgpd.spec.ts` escrito (sobe a API com log em `info` e confere CPF, nascimento, telefone, senha e cookies); CI verde; também mascara CPF no caminho da URL logada._
- [x] T113 [P] Acessibilidade: axe-core em todas as telas do painel e do terminal, teclado e contraste nos temas claro e escuro, **e viewport de celular nas telas do terminal** (constituição VIII). _Entregue na PR #35 (2026-11-30): `apps/web/e2e/a11y-telas.spec.ts` cobre 25 telas do painel nos temas claro e escuro (axe WCAG 2.2 AA, com contraste), 360 px sem rolagem lateral e teclado (skip link e foco visível); o terminal de aceite em celular segue no E2E da US3. CI verde._
- [x] T114 [P] Desempenho: busca < 1 s com 5.000 pessoas, situação < 300 ms (teste de carga simples) [SC-002, SC-007]. *(A meta de importação de 300 linhas volta com a US7.)* _Já coberto por `busca.spec.ts` (5.000 pessoas, < 1 s) e `situacao-api.spec.ts` (< 300 ms); conferido em 2026-11-29._
- [x] T115 Rodar a matriz completa nos dois bancos e fechar `db/portabilidade.md`; ensaiar a migração MySQL → PostgreSQL com script de cópia e conferência de contagens (plano de migração do `plan.md`). _Parcial (2026-11-29): CHECK da suspensão registrado em `db/portabilidade.md`; matriz já roda no CI. Falta o script de cópia MySQL → PostgreSQL e o ensaio, que pedem os dois bancos._ _Concluída (2026-11-30, PR #36): `apps/api/scripts/migrar-para-postgres.mjs` (`pnpm --filter @coworking/api migrar:postgres`, com `ORIGEM_URL` e `DESTINO_URL`) copia numa transação, exige destino vazio e confere por tabela contagem e resumo SHA-256 sem imprimir valores; o ensaio `test:migracao` roda no CI (popula o MySQL pela API real, copia para um PostgreSQL novo e confere; também recusa segunda cópia e detecta alteração). Ainda vale repetir o ensaio com uma cópia dos dados reais antes da virada._
- [x] T116 [P] Revisar a cobertura: todo cenário de aceite da spec tem teste; todo FR tem ao menos uma tarefa (tabela de rastreabilidade abaixo). _Relatório em `cobertura.md` (2026-11-29): nenhum FR não adiado sem teste; lacunas listadas._
- [ ] T117 Executar o `quickstart-mvp.md` (US1–US6) em homologação com a AMTECH, em máquina de quem não escreveu o código, e registrar ajustes e tempos (SC-001, SC-002). _O `quickstart.md` completo, com US7 e US8, fica para o desenvolvimento futuro._
- [ ] T118 [P] Atualizar spec, plano e esta lista com o que foi entregue; marcar spec como "Entregue" quando a DoD de todas as stories não adiadas estiver cumprida. _Parcial (2026-11-30): spec, README e esta lista atualizados com o que foi entregue. Falta marcar a spec como "Entregue" quando a T117 fechar. Registrado em aberto: alerta de histórico (FR-015) na ficha da **organização** (hoje só na ficha da pessoa) e fontes Made Tommy (`.woff2` licenciados) do DS PMM._

---

## Dependências e ordem de execução
- **Setup (T001–T008)** → **Fundação (T009–T029)** → stories → **Polimento (T112–T118)**.
- **Fase 2A**: T119 e T120 concluídas. A T119 era pré-requisito da US2 (T053); a US1 não dependia dela.
- **US1** não depende de nenhuma outra story (a tabela `organizacao` é criada na T036 por causa da FK de `acao`; o cadastro de organizações em si é da US2). **US2** depende só da fundação.
- **US3** depende de US1 e US2. **US4**, **US5** dependem de US3. **US6** depende só da fundação (pode rodar em paralelo a US1–US3 para liberar perfis e auditoria). **US7** (adiada) depende de US2. **US8** depende de US2 (retenção usa `pessoa`, `arquivo`).
- Dentro de cada story: testes (falhando) → migração e schema → contratos Zod → serviço → telas.
- Tarefas `[P]` de uma mesma fase tocam arquivos diferentes e podem andar juntas.
- Ordem sugerida de entrega: MVP (US1 → US2 → US3) → US6 → US4 → US5 → US8; US7 quando for retomada.

## Rastreabilidade FR → tarefas
| FR | Tarefas |
|---|---|
| FR-001 | T015 (instância única, sem inquilino), T036 |
| FR-002, FR-003 | T030, T031, T036, T038, T040 |
| FR-004, FR-004A, FR-005, FR-006, FR-007 | T032–T034, T036, T039, T041, T121 |
| FR-008 a FR-015 | T043–T047, T049, T051–T054, T119, T122, T125 |
| FR-016 a FR-022 | T055–T062, T064, T066–T071, T121, T123, T124, T126 |
| FR-023 | T072, T073, T079, T080 |
| FR-024 a FR-027 | T074–T076, T078, T079, T128 |
| FR-028 a FR-032 | T082–T084, T086, T088, T089 |
| FR-033 a FR-036 | T013, T020, T091–T093, T095, T119, T120, T129 |
| FR-037, FR-038 | ⏸ T098, T100–T102 (adiadas) |
| FR-039 | T014, T022, T096 |
| FR-040 a FR-042 | T104–T106, T108–T110 |

## Rastreabilidade SC → tarefas
| SC | Tarefas |
|---|---|
| SC-001 | T063, T117 (cronometrar no roteiro) |
| SC-002 | T061, T114 |
| SC-003 | T055, T061, T089 |
| SC-004 | T061, T126 |
| SC-005 | T084 |
| SC-006 | T044, T061, T126 |
| SC-007 | T046, T114 |
| SC-008 | T012, T053, T119 |

## Rastreabilidade das decisões do `analyze.md`
| Achado | Tarefas |
|---|---|
| A1 renovação antecipada | T064, T072, T079, T128 |
| A2 aceite a atualizar | T055, T061, T065, T066, T070, T123 |
| A3 permissões | T053, T119 |
| M1 seeds de Regimento e Termo | T027 (reescrita), T042 |
| M3 e B5 autenticação | T120 (conferido: bloqueio já só em `servidor`; sem 2FA) |
| M4 testes faltantes | T121, T122, T125, T129 |
| M5 contagem de vagas | T124 |
| B4 mobile-first | T071, T113 |
| M2 retenção do log, M6 importação | ⏸ adiados (T106, T110, Fase 9) |
