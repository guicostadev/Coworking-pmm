# Templates — Spec, Plano e Tarefas

> Modelos usados em todas as features, adaptados do GitHub Spec Kit para pt-BR. Copie a seção correspondente ao criar cada documento em `specs/NNN-nome/`.

---

## 1. Template de `spec.md` (etapa specify)

```markdown
# Especificação da Feature: [NOME]

**Pasta / branch**: `NNN-nome-curto`
**Criada em**: AAAA-MM-DD
**Status**: Rascunho | Em esclarecimento | Aprovada | Em implementação | Entregue
**Entrada**: [descrição original do pedido]

## Cenários de usuário e testes *(obrigatório)*

### User Story 1 — [Título curto] (Prioridade: P1)
[Jornada em linguagem simples, do ponto de vista de quem usa.]

**Por que esta prioridade**: [valor entregue e por que vem antes das outras]

**Teste independente**: [como demonstrar esta story sozinha e qual valor ela entrega]

**Cenários de aceite**:
1. **Dado** [estado inicial], **quando** [ação], **então** [resultado esperado]
2. ...

### User Story 2 — [Título] (Prioridade: P2)
...

### Casos de borda
- O que acontece quando [condição limite]?
- Como o sistema lida com [erro]?

## Requisitos *(obrigatório)*

### Requisitos funcionais
- **FR-001**: O sistema DEVE [capacidade específica e testável] (fonte normativa, se houver: ex. "art. 24, § 4º")
- **FR-002**: O sistema DEVE [...] [NEEDS CLARIFICATION: pergunta objetiva]

> No máximo 3 marcadores `[NEEDS CLARIFICATION]` por rascunho: só para decisões que mudam escopo, segurança ou experiência e não têm padrão razoável. O resto vira *Premissa*.

### Entidades-chave *(se houver dados)*
- **[Entidade]**: o que representa, atributos principais e relações, sem detalhes de implementação.

## Critérios de sucesso *(obrigatório)*
- **SC-001**: [métrica mensurável, verificável e agnóstica de tecnologia]

## Premissas
- [suposição razoável adotada no lugar de uma pergunta]

## Fora do escopo
- [o que não será feito nesta feature e onde será tratado]

## Esclarecimentos
### Sessão AAAA-MM-DD
- P: [pergunta] → R: [resposta] (afeta FR-###)

## Checklist de qualidade da spec
- [ ] Sem detalhes de implementação (linguagens, frameworks, APIs, tabelas)
- [ ] Focada em valor para o usuário e no negócio
- [ ] Requisitos testáveis e sem ambiguidade
- [ ] Critérios de sucesso mensuráveis e agnósticos de tecnologia
- [ ] Todas as stories com teste independente e cenários de aceite
- [ ] Casos de borda identificados
- [ ] Escopo delimitado; premissas e dependências explícitas
- [ ] Nenhum `[NEEDS CLARIFICATION]` restante
```

---

## 2. Template de `plan.md` (etapa plan)

```markdown
# Plano de Implementação: [NOME]

**Feature**: `NNN-nome` | **Data**: AAAA-MM-DD | **Spec**: `specs/NNN-nome/spec.md`

## Resumo
[Requisito principal da spec + abordagem técnica escolhida, em poucas linhas.]

## Contexto técnico
- **Linguagem / versão**:
- **Dependências principais**:
- **Armazenamento**:
- **Testes**:
- **Plataforma alvo / hospedagem**:
- **Metas de desempenho**:
- **Restrições**:
- **Escala / escopo**:

Itens desconhecidos são marcados `NEEDS CLARIFICATION` e resolvidos na Fase 0.

## Constitution Check
*Gate: precisa passar antes da Fase 0 e ser reavaliado depois da Fase 1.*

| Princípio | Atende? | Observação |
|---|---|---|
| I. Spec antes do código | | |
| II. Fatias verticais | | |
| III. Testes guiados por aceite | | |
| IV. Integridade de dados e do tempo | | |
| V. Privacidade e LGPD no poder público | | |
| VI. Impessoalidade, transparência e devido processo | | |
| VII. Simplicidade | | |
| VIII. Acessível e pt-BR | | |

## Estrutura do projeto

### Documentação desta feature
specs/NNN-nome/
├── spec.md
├── plan.md          # este arquivo
├── research.md      # Fase 0: decisões, alternativas e motivos
├── data-model.md    # Fase 1: entidades, campos, relações, regras de validação e de estado
├── contracts/       # Fase 1: contratos de rotas, server actions e eventos
├── quickstart.md    # Fase 1: roteiro de validação manual ponta a ponta
└── tasks.md         # etapa tasks

### Código-fonte
[Árvore real das pastas tocadas por esta feature.]

## Fase 0 — Pesquisa
Para cada incógnita do contexto técnico: decisão, motivo e alternativas consideradas → `research.md`.

## Fase 1 — Design e contratos
1. Entidades da spec → `data-model.md`
2. Cada ação de usuário → contrato em `contracts/`
3. Cenários de aceite → roteiro em `quickstart.md`
4. Reavaliar o Constitution Check

## Rastreamento de complexidade
*Preencher somente se o Constitution Check tiver violações justificadas.*

| Violação | Por que é necessária | Alternativa mais simples rejeitada porque |
|---|---|---|
```

---

## 3. Template de `tasks.md` (etapa tasks)

```markdown
# Tarefas: [NOME]

**Entrada**: `specs/NNN-nome/` (plan.md, spec.md, data-model.md, contracts/)

**Formato**: `- [ ] T### [P] [US#] Descrição com caminho do arquivo`
- `[P]`: pode rodar em paralelo (arquivos diferentes, sem dependência pendente)
- `[US#]`: story à qual a tarefa pertence (fases de setup e fundação não têm)

## Fase 1 — Setup
- [ ] T001 ...

## Fase 2 — Fundação *(bloqueia todas as stories)*
- [ ] T00X ...

**Checkpoint**: fundação pronta; stories podem começar.

## Fase 3 — US1: [título] (P1) 🎯 MVP
**Objetivo**: ...
**Teste independente**: ...

### Testes (escrever primeiro; devem falhar)
- [ ] T0XX [P] [US1] ...

### Implementação
- [ ] T0XX [US1] ...

**Checkpoint**: US1 funciona e é testável sozinha.

## Fase 4 — US2: [título] (P2)
...

## Fase N — Polimento e transversais
- [ ] Acessibilidade, desempenho, documentação, revisão de LGPD

## Dependências e ordem de execução
- Setup → Fundação → stories em ordem de prioridade (ou em paralelo, se a equipe permitir) → Polimento
- Dentro de cada story: testes → modelos → serviços → interface

## Convergência
*Seção acrescentada pela etapa converge somente se houver lacunas.*
```
