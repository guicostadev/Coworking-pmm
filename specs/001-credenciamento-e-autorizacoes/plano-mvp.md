# Plano para fechar o MVP da feature 001

**Data**: 2026-11-30 | **Escopo decidido pelo responsável pelo produto**: o MVP não considera auditoria (visualização do log), LGPD (imagem, requisições, exportação, retenção) nem importação de CSV. Esses itens ficam para um desenvolvimento futuro.

> **Andamento (2026-11-30):** etapas A (ambiente local), B (chave `MVP`) e C1–C2 (alerta da organização e acesso por perfil) entregues, com CI verde; a adequação das telas ao Design System (C0) também. A etapa D está neste PR. Faltam a E (aceite em homologação com a AMTECH) e a passada C3 com as quatro contas, que entra no roteiro do `quickstart-mvp.md`.

## 1. Escopo do MVP

**Dentro**: US1 (funcionamento, editais, modalidades), US2 (pessoas e organizações), US3 (autorização, aprovação, aceite no terminal e via SEI, recepção), US4 (vigência, revisão, renovação, substituição, desistência), US5 (decisões administrativas), US6 (equipe e perfis, login, troca e redefinição de senha).

**Fora (pós-MVP, sem apagar código nem IDs)**:
- US7 / T098–T103: importação de CSV.
- US8 / T104–T111: autorização de imagem, requisições, exportação, regras e rotina de retenção.
- T096/T097: tela e consulta do log de auditoria.

**Fica no código, mas fora da aceitação**: a gravação do log na mesma transação (FR-039), a cifragem de CPF, nascimento e telefone, a máscara de CPF e o CSRF são fundação e não se desligam. Só a tela do log e as telas e rotinas de LGPD saem do MVP.

## 2. Decisões tomadas

| # | Decisão | Resultado |
|---|---|---|
| D1 | Telas fora do MVP: esconder ou remover? | Escondidas por configuração (`MVP`, padrão ligado; `MVP=0` as libera), sem remover código. |
| D2 | Rotina `aplicarRetencao` (apaga dados sozinha) | Desligada por padrão; só roda com `RETENCAO_ATIVA=1`. Apagar dados sem o DPO ter validado os prazos é o maior risco. |
| D3 | Contas de homologação (Ana, Rafael, Carla, Bruno) | Mantidas, com a senha de homologação documentada. Nunca em produção (o seed já recusa). |

## 3. Etapas (uma PR por etapa, nesta ordem)

**Etapa A. Ambiente local com um comando** — ✅ entregue
- Serviço `semear` no `docker-compose.yml`, depois do `migrar`; API e worker só sobem depois dele.
- Healthchecks em `api` e `web`, para `docker compose up -d --build --wait` só voltar com tudo pronto.
- README da raiz reescrito (pré-requisitos, comando, endereços, contas, zerar, simular data, PostgreSQL, problemas comuns).
- Teste de fumaça no CI (saúde, página de entrada e login da Ana).

**Etapa B. Chave de escopo do MVP** — ✅ entregue
- `MVP` esconde do menu e responde "não encontrada" em Auditoria, Dados pessoais e Retenção.
- `RETENCAO_ATIVA` controla a rotina de retenção no worker.
- `tasks.md`, spec e README marcam US7, US8 e T096/T097 como pós-MVP, sem mudar IDs.
- O CI roda a suíte completa com `MVP=0` e um E2E em modo MVP.

**Etapa C. Pendências de código do MVP**
- C0 ✅ Telas no padrão do Design System (margens, cartões, cabeçalho com trilha e ação, menu em seções, estados vazios, tabelas empilháveis).
- C1 ✅ Alerta de histórico na ficha da organização (FR-015), na API e na tela, com teste.
- C2 ✅ Os 4 perfis conferidos contra a matriz de permissões (SC-008): teste que percorre as rotas por perfil e teste do menu por perfil.
- C3 ⏳ Mensagens de erro e estados vazios revisados com as quatro contas: feito dentro do roteiro do `quickstart-mvp.md` (etapa E).

**Etapa D. Documentação coerente** — este PR
- `plan.md` (princípio IX) e `product-overview.md` corrigidos.
- `quickstart-mvp.md`: o roteiro US1–US6 sem log, LGPD e CSV, com tempos de referência (SC-001 e SC-002).
- `docs/operacao-homologacao.md`: guia curto de operação para a AMTECH.

**Etapa E. Aceite do MVP**
- E1. Rodar o `quickstart-mvp.md` completo na máquina de quem não escreveu o código, com o compose da etapa A, e registrar ajustes (T117 reduzida ao escopo do MVP).
- E2. Corrigir os ajustes encontrados (PRs pequenas).
- E3. T118: marcar a spec como "MVP entregue", registrar o pós-MVP e criar a tag `v0.1.0-mvp`.

## 4. Pós-MVP (registrado, não planejado agora)
- US7 (importação de CSV), esclarecendo antes se o CSV traz a autorização de destino.
- US8 completa e eliminação dos logs de auditoria, depois da validação do DPO (base legal e prazos).
- Tela do log de auditoria.
- Fontes Made Tommy (`.woff2` licenciados, via SECOM), favicon e demais pendências do README (P01, P10, P12, P14).
- Formulários não cadastrais (Coworking, Editais, Decisões, Equipe) na grade e nas seções do modelo do DS.
- Edital do Impulso e modelo do Termo (arquivos ainda não anexados).
- Migração real MySQL → PostgreSQL: ensaiar com cópia dos dados reais.

## 5. Riscos
- **Seed em produção**: o MVP em homologação usa contas fictícias; o seed recusa produção, e a documentação deixa claro que as contas reais são criadas pela Ana.
- **Senha única de homologação** não pode vazar para ambiente exposto: o compose é só local.
- **Dados pessoais de teste** devem ser fictícios; a retenção fica desligada, então nada é apagado sozinho.
