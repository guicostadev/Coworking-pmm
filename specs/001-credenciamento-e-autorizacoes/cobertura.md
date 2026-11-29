# Cobertura da feature 001 (T116)

**Data**: 2026-11-29 | **Escopo**: backend entregue (US1 a US6 e US8; US7 adiada) | **Método**: busca por `FR-###` e por `USn-cX` em `apps/api/test` e `apps/web/e2e`, mais leitura dos nomes dos testes.

## Requisitos funcionais
- 43 FR na spec. **39 citados em ao menos um teste.** Sem referência direta: FR-001 (instância única, é decisão de arquitetura, sem comportamento a testar), FR-036 (último administrador e último autorizador: coberto por `ultimo-admin.spec.ts`, que cita FR-034) e FR-037/FR-038 (importação, adiada com a US7).
- Nenhum FR não adiado está sem teste.

## Cenários de aceite
| Story | Cenários | Situação |
|---|---|---|
| US2, US3, US4, US5, US8 | 5, 9, 7, 7, 3 | todos citados por `USn-cX` em teste |
| US1 | 5 | cobertos pelo comportamento (`funcionamento`, `editais`, `acoes`), mas os testes não levam a etiqueta `US1-cX` |
| US6 | 7 | cobertos (`equipe`, `ultimo-admin`, `perfis`, `reset-senha`), sem a etiqueta `US6-cX` |
| US7 | 3 | adiada |

## Lacunas reais
1. **Telas e E2E** (T035, T048, T063, T077, T085, T094, T107): dependem da T130.
2. **Etiquetas `US1-cX` e `US6-cX`** ausentes nos testes de integração: rastreabilidade, sem risco funcional.
3. **CHECK da suspensão** (US5) não estava registrado em `db/portabilidade.md`; registrado nesta revisão (T115).
4. O PostgreSQL de teste é criado por `db push`, então **nenhum teste exercita o CHECK no banco**; a regra é garantida pela API (`SUSPENSAO_FORA_DO_INTERVALO`). Vale um teste de banco quando a migração para PostgreSQL for ensaiada.
