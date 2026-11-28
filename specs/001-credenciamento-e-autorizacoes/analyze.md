# Relatório de análise: Credenciamento e autorizações de uso

**Feature**: `001-credenciamento-e-autorizacoes` | **Data**: 2026-11-28 | **Tipo**: análise somente leitura; as correções foram aplicadas depois, na mesma data, conforme as decisões do responsável pelo produto (seção "Achados e resolução").
**Artefatos analisados**: constitution v3.0.1, spec.md, plan.md, data-model.md, contracts/api-rest.md, quickstart.md, tasks.md (T001–T118). `research.md` não foi relido.

## Resumo
- **Cobertura**: 42/42 FR (incl. FR-004A) e 8/8 SC tinham tarefa; os 44 cenários de aceite tinham teste. Constituição sem violação, exceto M7 (princípio V) e o processo (A4).
- **Achados**: 4 altos, 7 médios, 5 baixos.
- **Decisão de 2026-11-28**: aceitas todas as correções propostas, exceto **M2 (retenção do log de auditoria)** e **M6 (importação de CSV)**, que ficam para o futuro.
- **Revisão posterior (mesmo dia)**: ao abrir o código, B5/T120 foi corrigido. O bloqueio por tentativas já estava só em `servidor` (controlador de login próprio, com testes), então a proposta de movê-lo para o Better Auth foi descartada e a documentação é que foi ajustada.

## Achados e resolução

### Altos
| ID | Problema | Resolução | Onde |
|---|---|---|---|
| A1 | A chave primária de `ocupacao_vigente` impedia renovar na janela de 30 dias (FR-019, FR-025). | **Aplicada.** A renovação transfere, na mesma transação, a linha de `ocupacao_vigente` e a vaga para a nova autorização, que começa no dia seguinte ao fim da anterior. | spec FR-018/019/025, US4-c7; data-model §4, §8; contratos D, I; T064, T072, T079, T128 |
| A2 | Nova versão do Regimento bloquearia o acesso, contra o caso de borda "aceite a atualizar". | **Aplicada.** Passo 6 aceita aceite válido de qualquer versão; resposta traz `aceiteAtualizar`; acesso não muda. | spec FR-020/022; data-model §7; contratos C, D; T055, T061, T065, T066, T070, T123 |
| A3 | `cadastrar_pessoas` ausente do Administrador e do Autorizador; permissão da ficha completa inexistente. | **Aplicada e implementada (PR #2, T119).** Nova permissão `ver_ficha_completa` (Administrador, Autorizador, Atendimento); Administrador também tem `cadastrar_pessoas`; Recepção não vê a ficha completa. | spec FR-013/034; data-model §5; contratos C; T053, T119 |
| A4 | Implementação (T001–T029) começou antes do analyze; status desatualizados. | **Aplicada.** Spec passa a "Em implementação"; README e `tasks.md` atualizados; este relatório regulariza o passo. | spec, README, tasks |

### Médios
| ID | Problema | Resolução | Onde |
|---|---|---|---|
| M1 | Seeds de Regimento e Termo sem tarefa; T027 contraditória. | **Aplicada.** T027 reescrita; T042 semeia horário, espaços, Regimento e Termo de exemplo. | tasks T027, T042 |
| M2 | Retenção de 5 anos do log x tabela só de inserção; JSON do log com dados pessoais. | **Adiado.** O prazo fica registrado, nenhuma rotina elimina logs por ora. | spec FR-042; data-model §5, §6; tasks T106, T110 |
| M3 | `dois_fatores` no data-model apesar de não haver 2FA. | **Conferido no código: a tabela não existe.** Removida do data-model. | data-model §5; T120 |
| M4 | Regras e casos de borda sem teste. | **Aplicada.** T121 (edital encerrado, idade mínima, menores, vínculo), T122 (desligamento, organização sem aprovados), T125 (filtros), T129 (reset de senha, novo cenário US6-c7). | tasks |
| M5 | Contagem de vagas indefinida. | **Aplicada.** Definida no FR-018 e no data-model §4; teste T124. | spec; data-model; T124 |
| M6 | Importação CSV: escopo ambíguo (FR-037 x US7 x US2). | **Adiado** com a US7 (Fase 9, T098–T103). Esclarecer ao retomar. | spec US7; tasks Fase 9 |
| M7 | Spec sem finalidade e base legal. | **Aplicada.** Seção "Finalidade e base legal" na spec, pendente do DPO. | spec |

### Baixos
| ID | Resolução |
|---|---|
| B1 | Motivos do US3-c6 completados (aguardando início, aguardando aprovação do gestor; aviso "aceite a atualizar"). |
| B2 | T055/T066 esclarecidas: a função pura implementa os 9 passos na US3; T079/T089 só alimentam os dados. |
| B3 | Esclarecimentos da spec reordenados (sessões 1 a 7). |
| B4 | Terminal de aceite mobile-first com teste de viewport (T071, T113). |
| B5 | **Corrigido após ver o código:** o bloqueio por tentativas fica só em `servidor` (`tentativas_falhas`, `bloqueado_ate`), gerido pelo controlador de login. Documentação ajustada; sem mudança de código (T120). |

## Cobertura depois das correções
- FR → tarefas e SC → tarefas: completos (tabelas no `tasks.md`); FR-037 e FR-038 ficam ⏸ com a US7.
- Cenários de aceite: 46 (acrescidos US4-c7 e US6-c7), todos com teste.
- Constituição: sem violação; princípio V atendido na forma (base legal declarada), com confirmação do DPO pendente.

## Pendências que continuam abertas
1. Confirmar com o DPO a base legal e os prazos de retenção (README P03 e P04).
2. Futuro: tratar a eliminação dos logs de auditoria (usuário de banco do worker com DELETE restrito, saneamento do JSON de `antes`/`depois`).
3. Futuro: esclarecer e implementar a importação de CSV (US7).
