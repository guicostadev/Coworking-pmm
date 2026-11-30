# Quickstart do MVP — Feature 001

**Data**: 2026-11-30 | **Escopo**: US1 a US6. Fora do MVP (ver `plano-mvp.md`): importação de CSV (US7), dados pessoais e retenção (US8) e a tela do log de auditoria.

Roteiro para quem **não escreveu o código** conferir o MVP numa máquina com Docker. Os testes automatizados cobrem os mesmos cenários; este roteiro é a demonstração e o aceite com a AMTECH. Anote, em cada passo, se funcionou, o que confundiu e quanto tempo levou.

## Preparação (≈ 5 min na primeira vez)
1. Instale o Docker com Compose v2 e clone o repositório.
2. Na raiz: `docker compose up -d --build --wait`. O comando só volta quando tudo está pronto.
3. Abra `http://localhost:8080` (sistema) e `http://localhost:8025` (e-mails enviados, Mailpit).
4. Contas de teste, todas com a senha `homologacao-2026!`: `ana` (Administradora), `rafael` (Autorizador), `carla` (Atendimento), `bruno` (Recepção).
5. Use um navegador por conta, ou janelas anônimas, para alternar sem sair.
6. Para recomeçar do zero: `docker compose down -v` e suba de novo. Detalhes em `docs/operacao-homologacao.md`.

**Conferir antes de começar**: no menu da Ana não aparecem Auditoria, Dados pessoais nem Retenção de dados (estão fora do MVP).

## US1 — Funcionamento, edital e modalidades (Ana)
1. Em **Coworking › Funcionamento**, conferir os turnos; cadastrar fechamento em 24/12 "ponto facultativo".
2. Cadastrar o programa "Impulso Maringá", um edital de teste com 40 vagas e a modalidade "Residente 3x" (3 dias, 12 h, manhã e tarde).
3. Tentar modalidade com 60 h semanais só no turno da manhã → recusa com explicação.
4. Cadastrar a instituição "Faculdade Exemplo" e a ação "Curso de programação — turma 1" (03/03 a 30/06, ter/qui noite, 25 vagas).

## US2 — Pessoas e organizações (Carla)
1. Cadastrar pessoa adulta com foto → aparece "Sem autorização", CPF mascarado na lista. **Cronometrar**: cadastrar e indicar numa autorização em menos de 3 minutos (SC-001).
2. Repetir o mesmo CPF → aviso com botão "Abrir cadastro existente".
3. Cadastrar menor de 17 anos → fica "Aguardando termo do responsável"; tentar indicá-la → bloqueio.
4. Cadastrar startup com CNPJ válido e indicar o responsável.

## US3 — Autorização, aprovação e aceite
1. (Carla) Emitir autorização da startup em "Residente 3x" e indicar duas pessoas.
2. (Rafael) Aprovar uma e recusar outra com motivo; conferir vagas ocupadas = 1.
3. (Carla) Abrir o terminal de aceite da pessoa aprovada; o código chega no Mailpit; a pessoa digita o código → aceite válido.
4. (Bruno) Consultar a pessoa → "Acesso liberado", foto, turnos e vigência. **Cronometrar**: a resposta sai em menos de 10 segundos (SC-002). Consultar a recusada → "Sem acesso — recusada".
5. (Carla) Registrar o aceite via SEI para outra pessoa → "Aguardando aprovação do gestor"; (Rafael) aprova → acesso liberado.
6. Indicar um aluno na ação do curso → só tem acesso nos dias e turnos do curso.

## US4 — Vigência e mudanças (Rafael)
1. Subir com a data simulada: `APP_HOJE=AAAA-MM-DD docker compose up -d --wait` (dia seguinte ao fim da autorização) → "Encerrada".
2. Conferir a lista "A vencer".
3. Revisar a modalidade com efeito futuro; renovar em edital que exige PJ para uma pessoa física sem organização → bloqueio.

## US5 — Decisões (Ana)
1. Advertência → entra no histórico, acesso continua.
2. Suspensão de 10 dias → "Suspensa até …"; avançar `APP_HOJE` para o 11º dia → "Acesso liberado".
3. Suspensão de 3 dias → recusa.
4. Descredenciamento → vaga liberada e prazo de recurso em dias úteis (conferir com um feriado no meio). Abrir a ficha da pessoa **e a da organização** → aviso de histórico, sem bloquear.

## US6 — Equipe e perfis (Ana)
1. Criar a conta de um servidor como Atendimento; o e-mail com a senha provisória aparece no Mailpit; no primeiro login ele é obrigado a trocar a senha. Tentar aprovar indicação com ele → negado.
2. Errar a senha 5 vezes → conta bloqueada por 15 minutos.
3. Desativar a conta com o servidor logado → a sessão dele cai na próxima ação.
4. Tentar retirar o próprio perfil de única administradora → impedido, com explicação.

## Passada de mensagens (com as quatro contas)
Em cada conta, abrir todas as telas do menu e anotar: mensagem de erro confusa, lista vazia sem orientação, botão que aparece sem poder usar, texto sem acento ou em inglês. Perfis esperados no menu:

| Conta | Vê no menu |
|---|---|
| Ana | Início, Pessoas, Organizações, Autorizações, Recepção, Decisões, Coworking, Editais e ações, Equipe, Perfis |
| Rafael | Início, Pessoas, Organizações, Autorizações, A vencer, Recepção |
| Carla | Início, Pessoas, Organizações, Autorizações, Recepção |
| Bruno | Início, Pessoas, Organizações, Autorizações, Recepção |

## Verificações transversais
- Nenhum CPF completo nem senha nos logs: `docker compose logs api web | grep -E "[0-9]{11}"` sem resultados.
- `pnpm --filter @coworking/web exec playwright test` (com o compose no ar) sem violações do axe-core.
- Tema escuro funcionando nas telas principais (botão de lua na barra superior).
- Telas em celular (360 px): sem rolagem lateral da página; tabelas empilham.

## Registro do aceite
| Passo | Funcionou? | Tempo | Observação |
|---|---|---|---|
| | | | |
