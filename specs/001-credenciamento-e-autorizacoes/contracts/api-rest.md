# Contratos: API REST (NestJS) — Feature 001

**Feature**: `001-credenciamento-e-autorizacoes` | **Data**: 2026-11-27 (revisado: backend NestJS separado; **revisado em 2026-11-28** após `analyze.md`: permissão `ver_ficha_completa`, `aceiteAtualizar`, renovação com transferência de ocupação, seção G adiada)

## Regras gerais
- Base: `/api/v1`. JSON em UTF-8. Documentação OpenAPI gerada em `/api/v1/docs` (só em homologação).
- Entradas validadas na API com os schemas Zod de `packages/contratos` (o frontend usa os mesmos para dar retorno imediato, mas a decisão é da API).
- Autenticação por cookie de sessão `HttpOnly` (Better Auth). Métodos que alteram dados exigem cabeçalho CSRF.
- Cada endpoint declara uma **permissão** (matriz no `data-model.md`, seção 5), checada por um guard do NestJS.
- Toda alteração grava o registro de auditoria na mesma transação.
- Respostas de erro: `{ "erro": { "codigo": "...", "mensagem": "...", "campos": { ... } } }`, mensagens em pt-BR, **sem** CPF, nascimento ou telefone. Status HTTP: 400 (`ENTRADA_INVALIDA`), 401 (`NAO_AUTENTICADO`), 403 (`SEM_PERMISSAO`), 404, 409 (conflitos de regra e `CONFLITO_CONCORRENCIA`), 422 (regra de negócio violada), 429 (limite de tentativas).
- Listas paginadas: `?pagina=&tamanho=` → `{ itens, total, pagina }`.

---

## 0. Autenticação da equipe (US6; FR-033)
Rotas do Better Auth montadas em `/api/v1/auth/*`.

| Método e rota | Uso | Erros específicos |
|---|---|---|
| `POST /auth/sign-in/username` | `{ usuario, senha }` → sessão | `CREDENCIAIS_INVALIDAS`, `CONTA_BLOQUEADA` (429, com `ate`), `CONTA_DESATIVADA` |
| `POST /auth/change-password` | troca obrigatória da senha provisória | `SENHA_FRACA`, `SENHA_COMPROMETIDA` |
| `POST /auth/forget-password` / `reset-password` | link por e-mail do servidor; ao redefinir, as sessões anteriores são encerradas | `LINK_INVALIDO_OU_EXPIRADO`, `SENHA_FRACA` |
| `POST /auth/sign-out` | encerra a sessão | — |
| `GET /eu` | servidor logado, perfis e permissões efetivas | — |

## A. Coworking (US1)
| Método e rota | Permissão | Entrada (resumo) | Erros específicos | FR |
|---|---|---|---|---|
| `GET /funcionamento?data=` | `consultar_situacao` | — | — | FR-002 |
| `POST /funcionamento` | `configurar_coworking` | `vigenteDesde`, `turnos[] {diaSemana, nome, inicio, fim, exigeReserva}` | `TURNOS_SOBREPOSTOS`, `FIM_ANTES_INICIO` | FR-002 |
| `POST /excecoes-data` | `configurar_coworking` | `data`, `espacoId?`, `tipo`, `inicio?`, `fim?`, `motivo` | `MOTIVO_OBRIGATORIO` | FR-002 |
| `GET/POST/PUT /espacos-trabalho[/:id]` | `configurar_coworking` (escrita) | `nome`, `capacidade`, `ativo` | `NOME_DUPLICADO`, `CAPACIDADE_INVALIDA` | FR-003 |
| `GET/POST/DELETE /feriados[/:id]` | `configurar_coworking` (escrita) | `data`, `descricao`, `abrangencia` | `DATA_DUPLICADA` | Const. IV |

## B. Programas, editais, modalidades, ações, documentos (US1)
| Método e rota | Permissão | Entrada (resumo) | Erros específicos | FR |
|---|---|---|---|---|
| `GET/POST/PUT /programas[/:id]` | `gerir_editais_acoes` | `nome`, `descricao` | `NOME_DUPLICADO` | FR-004 |
| `GET/POST/PUT /editais[/:id]` | `gerir_editais_acoes` | `programaId`, `numero`, `ano`, `link`, `vigencia`, `vagasTotal`, regras (FR-006) | `EDITAL_DUPLICADO`, `VIGENCIA_INVALIDA` | FR-004, FR-006 |
| `POST/PUT /editais/:id/modalidades[/:mid]` | `gerir_editais_acoes` | `nome`, `frequenciaMinDias`, `cargaHorariaSemanalMin`, `turnos[]`, `vagas` | `CARGA_INCOMPATIVEL_COM_FUNCIONAMENTO`, `VAGAS_EXCEDEM_EDITAL` | FR-005 |
| `GET/POST/PUT /acoes[/:id]` | `gerir_editais_acoes` | `nome`, `organizacaoId` (INSTITUICAO), `periodo`, `horarios[]`, `vagas` | `ORGANIZACAO_NAO_E_INSTITUICAO`, `HORARIO_FORA_DO_FUNCIONAMENTO` | FR-004A |
| `GET /documentos-normativos/vigentes` | `consultar_situacao` | — | — | FR-007 |
| `POST /documentos-normativos` (multipart) | `gerir_editais_acoes` | `tipo`, `identificacao`, `versao`, `vigenteDesde`, `arquivo` ou `link` | `VERSAO_DUPLICADA` | FR-007 |

## C. Pessoas e organizações (US2, US8)
| Método e rota | Permissão | Entrada (resumo) | Erros específicos | FR |
|---|---|---|---|---|
| `POST /pessoas` (multipart, foto JPEG/PNG ≤ 5 MB) | `cadastrar_pessoas` | `nomeCompleto`, `nomeSocial?`, `cpf`, `nascimento`, `email`, `telefone`, `perfil`, `projeto`, `foto` | `CPF_INVALIDO`, `CPF_JA_CADASTRADO` (409, com `pessoaId`), `EMAIL_JA_CADASTRADO` | FR-008, FR-010, FR-011 |
| `PATCH /pessoas/:id` | `cadastrar_pessoas` | campos parciais | idem | FR-008 |
| `GET /pessoas?busca=&situacao=&editalId=&modalidadeId=&perfil=` | `consultar_situacao` | busca por nome, CPF, CNPJ, e-mail ou projeto (CPF vai no corpo de `POST /pessoas/busca` para não aparecer em URL ou log) | — | FR-012, FR-014 |
| `GET /pessoas/:id` | `consultar_situacao` (resumo) / `ver_ficha_completa` (ficha completa, auditada como `pessoa.ver_ficha_completa`) | — | `SEM_PERMISSAO` se pedir a ficha completa sem a permissão | FR-013, FR-015, FR-039 |
| `GET /pessoas/:id/foto` | `consultar_situacao` | — | — | FR-022 |
| `POST /pessoas/:id/termo-responsavel` (multipart) | `registrar_termo_responsavel` | responsável (nome, CPF, parentesco), `arquivo` | `PESSOA_NAO_E_MENOR` | FR-011 |
| `POST/DELETE /pessoas/:id/autorizacao-imagem` | `registrar_autorizacao_imagem` | `data` (POST) | autorização (`id`, `autorizadaEm`, `revogadaEm`); erros `IMAGEM_JA_AUTORIZADA`, `IMAGEM_NAO_AUTORIZADA`; revogar fecha a linha e mantém o histórico | FR-040 |
| `GET /pessoas/:id/autorizacao-imagem` | `consultar_situacao` | — | `{ vigente, historico[] }` | FR-040 |
| `GET /lgpd/imagem/nao-autorizam` | `consultar_situacao` | `pagina`, `tamanho` | `{ itens[{id,nome,perfil}], total, pagina }`: quem não autoriza imagem | FR-040 |
| `POST /organizacoes`, `PATCH /organizacoes/:id` | `cadastrar_pessoas` | `tipo`, `cnpj`, `razaoSocial`, `nomeFantasia`, contato, `projeto` | `CNPJ_INVALIDO`, `CNPJ_JA_CADASTRADO` | FR-009 |
| `GET /organizacoes/:id` | `consultar_situacao` (resumo) / `ver_ficha_completa` (ficha completa) | — | — | FR-013 |
| `POST /organizacoes/:id/vinculos`, `POST /organizacoes/:id/vinculos/:vid/desligamento` | `cadastrar_pessoas` | `pessoaId`, `papel`, `data` (o desligamento retira as indicações da pessoa nas autorizações da organização, na data) | `JA_VINCULADA` | FR-009 |

**Resposta de busca**: `id`, `nome` (social, se houver), `cpfMascarado`, `perfil`, `situacaoAcesso { liberado, rotulo, motivo, mudaEm?, aceiteAtualizar }`, `alertaHistorico`. Nunca devolve CPF completo.

## D. Autorizações (US3, US4)
| Método e rota | Permissão | Entrada (resumo) | Erros específicos | FR |
|---|---|---|---|---|
| `GET /autorizacoes` | `consultar_situacao` | query `pendentes?`, `pagina?`, `tamanho?` (≤100) → lista resumida com titular, vínculo, período e contagem de indicações; o detalhe `GET /autorizacoes/:id` traz `modalidadesDoEdital` para a revisão de modalidade | — | FR-016, FR-022 |
| `GET /autorizacoes/opcoes` | `emitir_autorizacao` | — → editais vigentes com modalidades e ações vigentes para a emissão (declarada antes de `/autorizacoes/:id`) | — | FR-016 |
| `POST /autorizacoes` | `emitir_autorizacao` | `titular {pessoaId \| organizacaoId}`, `vinculo {editalId+modalidadeId \| acaoId}`, `inicio?`, `fim?` | `EDITAL_ENCERRADO`, `ACAO_ENCERRADA`, `TITULAR_INVALIDO` | FR-016 |
| `POST /autorizacoes/:id/indicacoes` | `emitir_autorizacao` | `pessoaId` | `PESSOA_JA_EM_AUTORIZACAO_VIGENTE`, `PESSOA_AGUARDA_TERMO_RESPONSAVEL`, `IDADE_ABAIXO_DO_MINIMO`, `MENOR_NAO_ACEITO_NO_EDITAL`, `PESSOA_NAO_VINCULADA_AO_TITULAR` | FR-006, FR-011, FR-017, FR-019 |
| `POST /indicacoes/:id/decisao` | `aprovar_indicacao` | `decisao` (APROVAR \| RECUSAR), `motivo?` | `SEM_VAGAS` (409), `PESSOA_JA_EM_AUTORIZACAO_VIGENTE` (409, na aprovação sob concorrência) | FR-017, FR-018, FR-019 |
| `POST /indicacoes/:id/aceite-terminal/inicio` | `registrar_aceite_terminal` | — → envia código; devolve versões vigentes e `textoHash` | `INDICACAO_NAO_APROVADA`, `ENVIO_EMAIL_FALHOU` | FR-020 |
| `POST /indicacoes/:id/aceite-terminal/confirmacao` | `registrar_aceite_terminal` | `codigo`, `textoHash`, `responsavelLegalConfirmou?` | `CODIGO_INVALIDO`, `CODIGO_EXPIRADO`, `TENTATIVAS_ESGOTADAS` (429), `VERSAO_MUDOU` | FR-020 |
| `POST /indicacoes/:id/aceite-sei` | `registrar_aceite_terminal` | `processoSei` | `PROCESSO_SEI_INVALIDO` | FR-020 |
| `POST /aceites/:id/decisao` | `aprovar_aceite_sei` | `decisao`, `motivo?` | — | FR-020 |
| `POST /autorizacoes/:id/revisao-modalidade` | `aprovar_mudanca_autorizacao` | `modalidadeNovaId`, `efeitoEm`, `motivo` | `SEM_VAGAS`, `MODALIDADE_DE_OUTRO_EDITAL` | FR-024 |
| `POST /autorizacoes/:id/renovacao` | `aprovar_mudanca_autorizacao` | `novoFim`, `titularPjId?` → cria a nova autorização a partir do dia seguinte ao fim da anterior, copia as indicações aprovadas e não retiradas (exceto descredenciadas e revogadas) e transfere `ocupacao_vigente` e vaga na mesma transação | `EDITAL_NAO_PERMITE_RENOVACAO`, `EDITAL_EXIGE_PJ`, `AUTORIZACAO_JA_RENOVADA`, `SEM_VAGAS` | FR-019, FR-025 |
| `POST /indicacoes/:id/substituicao` | `aprovar_mudanca_autorizacao` | `dataSaida`, `pessoaEntraId` | como indicação | FR-026 |
| `POST /autorizacoes/:id/desistencia` | `aprovar_mudanca_autorizacao` | `data`, `motivo` | — | FR-027 |
| `GET /pessoas/:id/situacao` e `POST /situacao/por-cpf` | `consultar_situacao` | — / `{ cpf }` | — | FR-021, FR-022 |
| `GET /autorizacoes/a-vencer?dias=30` | `aprovar_mudanca_autorizacao` | — | — | FR-023 |

**Resposta de situação**: `{ liberado, rotulo, motivo, mudaEm?, aceiteAtualizar, foto, modalidade, turnos, vigencia }`. `aceiteAtualizar = true` quando o aceite válido é de versão anterior à vigente; não muda `liberado`.

## E. Decisões administrativas (US5)
| Método e rota | Permissão | Entrada (resumo) | Erros específicos | FR |
|---|---|---|---|---|
| `POST /decisoes` (advertência FR-028, suspensão FR-029, descredenciamento FR-030, revogação FR-031) | `registrar_decisao` | `tipo`, `alvo {indicacaoId \| autorizacaoId}`, `processoSei`, `autoridade`, `dataDecisao`, `fundamentacao`, `efeitoInicio?`, `suspensaoDias?` (5–30), `intimacaoEm?` | `SUSPENSAO_FORA_DO_INTERVALO`, `CAMPOS_OBRIGATORIOS_DA_DECISAO` | FR-028 a FR-032 |
| `POST /decisoes/:id/recurso` | `registrar_decisao` | `processoSei`, `protocoladoEm` → resposta inclui `foraDoPrazo` (aviso) | `DECISAO_NAO_E_DESCREDENCIAMENTO` | FR-030 |
| `POST /decisoes/:id/recurso/resultado` | `registrar_decisao` | `resultado` (PROVIDO \| NAO_PROVIDO), `dataDecisao`, `fundamentacao`, `autoridade?` | `RECURSO_NAO_ENCONTRADO` (404), `RECURSO_JA_JULGADO` (409); provido restabelece vaga e ocupação se a vigência continua (`restabelecida`) | FR-030 |
| `GET /decisoes?pessoaId=\|autorizacaoId=` | `registrar_decisao` | — | decisões com `prazoRecursoAte` (descredenciamento) e `recurso` | FR-030 |

## F. Equipe e perfis (US6)
| Método e rota | Permissão | Entrada (resumo) | Erros específicos | FR |
|---|---|---|---|---|
| `POST /servidores` | `gerir_servidores` | `usuario`, `nome`, `email`, `perfis[]` → gera senha provisória enviada ao e-mail do servidor | `USUARIO_DUPLICADO`, `EMAIL_DUPLICADO` | FR-033, FR-035 |
| `PATCH /servidores/:id/perfis` | `gerir_servidores` | `perfis[]` | `ULTIMO_ADMINISTRADOR`, `ULTIMO_AUTORIZADOR` | FR-034, FR-036 |
| `POST /servidores/:id/desativacao`, `/reativacao` | `gerir_servidores` | — (desativar revoga todas as sessões) | `ULTIMO_ADMINISTRADOR`, `ULTIMO_AUTORIZADOR` | FR-035, FR-036 |
| `POST /servidores/:id/redefinicao-senha` | `gerir_servidores` | — → nova senha provisória por e-mail | — | FR-035 |
| `GET/POST/PUT /perfis[/:id]` | `gerir_perfis` | `nome`, `permissoes[]` | `ADMIN_SEM_GERIR_PERFIS`, `NOME_DUPLICADO` | FR-034 |

## G. Importação (US7) — **ADIADA**
Contratos preservados para quando a US7 voltar; **não implementar nesta entrega**.
| Método e rota | Permissão | Entrada | Saída / erros | FR |
|---|---|---|---|---|
| `GET /importacao/modelo.csv` | `importar_dados` | — | CSV com cabeçalhos e linha de exemplo fictícia | FR-037 |
| `POST /importacao/lotes` (multipart) | `importar_dados` | arquivo UTF-8, `;` ou `,`, ≤ 5.000 linhas | `loteId`, totais, linhas inválidas e duplicadas com motivo; nada gravado | FR-037 |
| `POST /importacao/lotes/:id/confirmacao` | `importar_dados` | — | relatório final; `LOTE_EXPIRADO` | FR-038 |
| `GET /importacao/lotes/:id/relatorio.csv` | `importar_dados` | — | relatório | FR-038 |

## H. Dados pessoais e auditoria (US8)
| Método e rota | Permissão | Entrada | Saída | FR |
|---|---|---|---|---|
| `POST /requisicoes-dados` | `exportar_dados_pessoais` | `pessoaId`, `tipo`, `protocolo`, `solicitante` | `requisicaoId` (+ dados da requisição); erro `PROTOCOLO_DUPLICADO` | FR-041 |
| `GET /requisicoes-dados?pessoaId=` | `exportar_dados_pessoais` | — | requisições da pessoa | FR-041 |
| `GET /pessoas/:id/exportacao?requisicao=` | `exportar_dados_pessoais` | — | JSON legível por máquina (`Content-Disposition: attachment`); auditado como `dados.exportar`; erros `REQUISICAO_INVALIDA` (422), `PESSOA_ANONIMIZADA` (409) | FR-041 |
| `GET/PUT /retencao/regras[/:tipo]` | `configurar_retencao` | `prazoDias`, `referencia` | — | FR-042 |
| `GET /auditoria?de=&ate=&servidorId=&entidade=&acao=` | `ver_log_auditoria` | — | lista paginada | FR-039 |

## I. Rotinas do worker (sem HTTP)
| Rotina | Quando (fuso do coworking) | Efeito | FR |
|---|---|---|---|
| `liberarOcupacoesVencidas` | diariamente 00:05 | remove `ocupacao_vigente` de autorizações com fim passado e zera `ocupa_vaga` das indicações dessas autorizações (linhas transferidas na renovação não são removidas) | FR-018, FR-019, FR-023 |
| `avisarAVencer` | diariamente 07:00 | e-mail ao Autorizador com autorizações que terminam em 30 dias | FR-023 |
| `aplicarRetencao` | diariamente 02:00 | elimina dados vencidos e arquivos; grava `retencao.eliminar`. **Não elimina** `registro_auditoria` (adiado) | FR-042 |
| `limparCodigosExpirados` | de hora em hora | apaga códigos de confirmação expirados. A limpeza de lotes de importação volta com a US7 | FR-020 |

## Frontend (apps/web) — rotas de tela
`/entrar`, `/trocar-senha`, `/painel` (início), `/coworking/*`, `/editais/*`, `/pessoas/*`, `/autorizacoes/*`, `/recepcao`, `/decisoes`, `/equipe/*`, `/dados-pessoais/*`, `/terminal/aceite/[indicacaoId]`. *(`/importacao` adiada com a US7.)* Cada tela só aparece no menu se `GET /eu` trouxer a permissão correspondente; a API confere de novo em toda chamada. As telas do terminal de aceite são mobile-first.
