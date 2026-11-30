# Quickstart: validação manual ponta a ponta — Feature 001

**Feature**: `001-credenciamento-e-autorizacoes` | **Data**: 2026-11-27

> **Para o MVP use o `quickstart-mvp.md`** (US1–US6, com o compose de um comando). Este roteiro completo, com US7 e US8, volta a valer quando elas forem retomadas.

Roteiro para conferir, depois da implementação, que cada user story funciona como a spec descreve. Os testes automatizados cobrem os mesmos cenários; este roteiro serve para a demonstração à AMTECH.

## Preparação
1. `pnpm install` e `docker compose up -d` (serviços `proxy`, `web`, `api`, `worker`, `mysql`, `mailpit` para ver e-mails em homologação).
2. `pnpm --filter api prisma migrate deploy && pnpm --filter api db:seed` — cria o horário padrão do README, 20 espaços de exemplo, os perfis padrão, o Regimento (Decreto nº 1846/2026) como documento vigente, um Termo de exemplo e quatro servidores fictícios: Ana (Administradora), Rafael (Autorizador), Carla (Atendimento) e Bruno (Recepção).
3. Os quatro servidores entram com usuário e senha de homologação; no primeiro acesso trocam a senha provisória.
4. Para conferir a portabilidade: `DB=postgres docker compose --profile postgres up -d` e repetir o seed; o roteiro abaixo deve funcionar igual.

## US1 — Funcionamento, edital e modalidades (Ana)
1. Conferir em **Coworking › Funcionamento** os turnos do README; cadastrar fechamento em 24/12 "ponto facultativo".
2. Cadastrar o programa "Impulso Maringá", um edital de teste com 40 vagas e a modalidade "Residente 3x" (3 dias, 12 h, manhã e tarde).
3. Tentar modalidade com 60 h semanais só no turno da manhã → recusa com explicação.
4. Cadastrar a instituição "Faculdade Exemplo" e a ação "Curso de programação — turma 1" (03/03 a 30/06, ter/qui noite, 25 vagas).

## US2 — Pessoas e organizações (Carla)
1. Cadastrar pessoa adulta com foto → aparece "Sem autorização", CPF mascarado na lista.
2. Repetir o mesmo CPF → aviso com botão "Abrir cadastro existente".
3. Cadastrar menor de 17 anos → fica "Aguardando termo do responsável"; tentar indicá-la → bloqueio.
4. Cadastrar startup com CNPJ válido e indicar responsável.

## US3 — Autorização, aprovação e aceite
1. (Carla) Emitir autorização da startup em "Residente 3x" e indicar duas pessoas.
2. (Rafael) Aprovar uma e recusar outra com motivo; conferir vagas ocupadas = 1.
3. (Carla) Abrir **Modo terminal** para a pessoa aprovada; código chega no Mailpit; a pessoa digita o código → aceite válido.
4. (Bruno) Buscar pela pessoa → "Acesso liberado", foto, turnos e vigência. Buscar a recusada → "Sem acesso — recusada".
5. Registrar aceite via SEI para outra pessoa → "Aguardando aprovação do gestor"; Rafael aprova → acesso liberado.
6. Indicar um aluno na ação do curso → só tem acesso nos dias e turnos do curso.

## US4 — Vigência e mudanças (Rafael)
1. Ajustar a data do sistema em homologação (`APP_HOJE=AAAA-MM-DD`) para o dia seguinte ao fim → autorização "Encerrada".
2. Conferir a lista "A vencer em 30 dias".
3. Revisar modalidade com efeito futuro; renovar em edital que exige PJ para uma pessoa física sem organização → bloqueio.

## US5 — Decisões (Ana)
1. Advertência → histórico, acesso continua.
2. Suspensão de 10 dias → "Suspensa até …"; avançar `APP_HOJE` para o 11º dia → "Acesso liberado".
3. Suspensão de 3 dias → recusa.
4. Descredenciamento → vaga liberada e prazo de recurso em dias úteis (conferir com um feriado no meio).

## US6 — Equipe e perfis (Ana)
1. Criar a conta de um servidor como Atendimento; o e-mail com senha provisória aparece no Mailpit; no primeiro login ele é obrigado a trocar a senha. Tentar aprovar indicação com ele → negado.
2. Errar a senha 5 vezes → conta bloqueada por 15 min.
3. Desativar a conta com o servidor logado → a sessão dele cai na próxima ação.
4. Criar perfil "Auditoria" só com `ver_log_auditoria`.
5. Tentar retirar o próprio perfil de única administradora → impedido.

## US7 — Importação (Ana)
1. Baixar o modelo, preencher 20 linhas com 2 erros, enviar → prévia sem gravação.
2. Confirmar → 18 importadas como "Aguardando aprovação"; baixar relatório.

## US8 — Dados pessoais (Ana / Carla)
1. Registrar e revogar autorização de imagem.
2. Registrar requisição e exportar dados → JSON; ver o evento no log.
3. Com `APP_HOJE` 91 dias após uma recusa, rodar `pnpm --filter api worker:retencao` → dados eliminados e evento no log.

## Verificações transversais
- Nenhum CPF completo nem senha em logs (`docker compose logs api web | grep -E "[0-9]{11}"` sem resultados).
- `GET /api/v1/docs` (homologação) mostra todos os endpoints de `contracts/api-rest.md`.
- `pnpm --filter web exec playwright test --project=a11y` sem violações do axe-core.
- Tema escuro do Design System PMM funcionando nas telas principais.
