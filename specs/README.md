# Specs — Coworking Público Impulso Maringá (Spec-Driven Development)

Este projeto segue desenvolvimento orientado a especificações no estilo **GitHub Spec Kit**: primeiro definimos princípios, depois especificamos o quê e por quê, depois planejamos o como, quebramos em tarefas e só então implementamos.

**Produto**: sistema de gestão do Espaço Coworking Público Impulso Maringá, operado pela AMTECH (Prefeitura de Maringá-PR). Espaço gratuito, regido pelo Decreto nº 1846/2026, por editais e por Termos de Autorização de Uso.
**Stack**: frontend Next.js e backend NestJS separados (TypeScript), login por usuário e senha, MySQL no início com migração prevista para PostgreSQL, contêineres Docker no datacenter da Prefeitura.
**Regra principal**: o Regimento Interno sempre prevalece, depois o README do controle de acesso e, por fim, o protótipo.
**Interface**: Design System PMM (Prefeitura de Maringá).

---

## Índice

| Documento | Conteúdo | Status |
|---|---|---|
| `specs/constitution.md` | Princípios não negociáveis, restrições técnicas, fluxo, DoD e governança | v3.0.1, emendada em 2026-11-27 |
| `specs/product-overview.md` | Contexto, personas, rastreabilidade regimento → features, mapa de features, questões em aberto, glossário | Rascunho |
| `specs/templates.md` | Modelos de `spec.md`, `plan.md` e `tasks.md` | — |
| `specs/referencias/decreto-1846-2026-regimento.md` | Texto do Regimento Interno (Decreto nº 1846/2026) | Referência principal |
| `specs/referencias/controle-acesso-readme-v2.md` | README do levantamento do controle de acesso biométrico v2.0 | Referência complementar |
| `specs/referencias/prototipo-coworking-maringa.md` | Resumo do protótipo "Coworking Maringá" (reservas, recepção, regras, perfis, relatórios, Design System PMM) e conflitos com as fontes superiores | Referência complementar |
| `specs/001-credenciamento-e-autorizacoes/spec.md` | Feature 001: funcionamento, editais, modalidades, usuários, autorizações de uso, decisões, equipe | **Em implementação** (código e telas entregues em 2026-11-30, falta a T117; aprovada em 2026-11-27; emendas das sessões 5, 6 e 7). US7 adiada |
| `specs/001-credenciamento-e-autorizacoes/plan.md` (+ `research.md`, `data-model.md`, `contracts/api-rest.md`, `quickstart.md`) | Plano técnico da 001: stack, decisões, modelo de dados, contratos, roteiro de validação | Plano concluído; `data-model.md` e `contracts/` revisados em 2026-11-28 |
| `specs/001-credenciamento-e-autorizacoes/tasks.md` | 132 tarefas (T001–T132) por fase e por story, testes primeiro, com rastreabilidade FR/SC → tarefas | **Concluídas, em 2026-11-30: fases 1, 2, 2A e 3 a 8 e 10 (API, telas e E2E das US1–US6 e US8), polimento T112–T116 (inclui acessibilidade em todas as telas nos dois temas e o ensaio da migração MySQL → PostgreSQL no CI), aceite via SEI e controle de tema, logotipo e ícones do DS PMM.** Abertas: T117 (quickstart em homologação com a AMTECH) e T118 (fechar a documentação e marcar a spec como "Entregue"). Fase 9 (US7) adiada. **MVP = US1–US6**: US7, US8 e a tela de auditoria ficam para depois (telas escondidas por `MVP`, retenção desligada por `RETENCAO_ATIVA`) |
| `specs/001-credenciamento-e-autorizacoes/plano-mvp.md` (+ `quickstart-mvp.md`, `docs/operacao-homologacao.md`) | Plano para fechar o MVP (US1–US6), roteiro de aceite e guia de operação da homologação | Etapas A–D entregues em 2026-11-30; falta a E (aceite com a AMTECH) |
| `specs/001-credenciamento-e-autorizacoes/analyze.md` | Relatório de consistência da 001 (achados A1–A4, M1–M7, B1–B5) e como cada um foi resolvido | Concluído em 2026-11-28; correções aplicadas |

**Referências pendentes**: edital do Programa Impulso Maringá; modelo do Termo de Autorização de Uso.

**Adiados por decisão do responsável pelo produto (2026-11-28)**: importação de CSV (US7) e eliminação dos logs de auditoria pelo prazo de retenção. Voltam à pauta no futuro; a importação precisa antes de esclarecimento (o CSV traz a autorização de destino?).

---

## Fluxo

```
constitution → specify → clarify → plan → [checklist] → tasks → analyze → implement → converge
```

| Etapa | O que produz | Quando avança |
|---|---|---|
| **specify** | `specs/NNN-nome/spec.md` | Stories, requisitos e critérios escritos |
| **clarify** | Seção *Esclarecimentos* na spec | Nenhum `[NEEDS CLARIFICATION]` restante e spec aprovada |
| **plan** | `plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md` | Constitution Check passou |
| **checklist** *(opcional)* | Checklists de qualidade dos requisitos | Revisor humano aprovou |
| **tasks** | `tasks.md` | Tarefas por fase e por story |
| **analyze** | Relatório de consistência (`analyze.md`; não edita os outros arquivos) | Sem conflitos críticos |
| **implement** | Código | Fases concluídas |
| **converge** | Tarefas extras em `tasks.md`, se houver lacunas | Implementação bate com spec, plano e tarefas |

---

## Como pedir cada etapa ao Claude neste Projeto
Em qualquer conversa do Projeto "Coworking":
- "Especifique a feature 003 (acesso e frequência)" → **specify**
- "Vamos esclarecer a spec 001" → **clarify**
- "Gere o plano da 001" → **plan**
- "Quebre a 001 em tarefas" → **tasks**
- "Analise a consistência da 001" → **analyze**
- "Implemente a 001" → **implement** (exige repositório Git)

## Regras para o Claude ao trabalhar neste Projeto
1. Ler `specs/constitution.md` antes de qualquer etapa; a constituição prevalece, e as normas (decreto, editais) prevalecem sobre ela.
2. Conferir requisitos contra `specs/referencias/` e citar o artigo de origem.
3. Usar `specs/templates.md` para criar novos documentos.
4. Não pular etapas sem pedido explícito; não planejar spec que ainda tenha `[NEEDS CLARIFICATION]`.
5. Ao criar documento ou mudar status, atualizar o índice acima e o mapa de features em `product-overview.md`.
6. Manter IDs estáveis (`US#`, `FR-###`, `SC-###`, `T###`) e nunca reaproveitá-los depois da aprovação.

---

## Quando houver repositório
Os documentos daqui podem ser espelhados num repositório com o Spec Kit inicializado: a constituição vai para `.specify/memory/constitution.md` e cada feature para `specs/NNN-nome/`. A partir daí, os comandos `/speckit.*` podem ser usados diretamente no repositório. **Repositório atual**: https://github.com/guicostadev/Coworking-pmm (a pasta `specs/` espelha este Projeto).
