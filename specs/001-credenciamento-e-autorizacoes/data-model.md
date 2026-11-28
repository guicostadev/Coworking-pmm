# Modelo de dados (Fase 1): Credenciamento e autorizações de uso

**Feature**: `001-credenciamento-e-autorizacoes` | **Data**: 2026-11-27 (revisado: Prisma e portabilidade MySQL → PostgreSQL; **revisado em 2026-11-28** após `analyze.md`: renovação com transferência de ocupação, contagem de vagas, `aceiteAtualizar`, permissão `ver_ficha_completa`; sem tabela de segundo fator)

Instância única (FR-001): não há coluna de inquilino; um banco atende só ao Coworking Público Impulso Maringá.

Convenções: tabelas e colunas em português, `snake_case`, definidas no `schema.prisma` da API. **Os tipos abaixo são lógicos** (VARCHAR, DATE, ENUM, BYTES…) e são mapeados pelo Prisma para MySQL agora e PostgreSQL depois; nenhum recurso exclusivo de um banco é usado (research R6). Chaves primárias `id`: UUID v7 gerado na API (CHAR(36) no MySQL, `uuid` no PostgreSQL). Datas e horas em UTC; datas civis (vigência, feriado) em DATE, interpretadas no fuso `America/Sao_Paulo`. Toda tabela tem `criado_em`, `atualizado_em`, `criado_por`, `atualizado_por`. Nada é apagado fisicamente, salvo pela rotina de retenção (FR-042). Campos marcados 🔒 são criptografados na aplicação (research R9).

---

## 1. Coworking e funcionamento

### `configuracao_funcionamento` (FR-002)
Versão do horário semanal, com início de validade.
| Coluna | Tipo | Regras |
|---|---|---|
| vigente_desde | DATE | único |
| observacao | VARCHAR(255) | |

### `turno` (FR-002)
| Coluna | Tipo | Regras |
|---|---|---|
| configuracao_id | FK | |
| dia_semana | TINYINT | 0 = domingo … 6 = sábado |
| nome | VARCHAR(40) | ex.: Manhã, Tarde, Noite |
| inicio, fim | TIME | `CHECK (fim > inicio)`; sem sobreposição no mesmo dia (validado na aplicação + teste) |
| exige_reserva | BOOL | ex.: noturno |

Padrão inicial (seed, README): seg–sex 08:00–12:00, 13:30–17:30, 18:00–22:00 (noite com reserva); sáb 08:00–12:00, 13:30–17:00.

### `excecao_data` (FR-002)
| Coluna | Tipo | Regras |
|---|---|---|
| data | DATE | |
| espaco_id | FK nula | nulo = coworking inteiro |
| tipo | ENUM('FECHADO','HORARIO_ESPECIAL') | |
| inicio, fim | TIME nulos | obrigatórios se `HORARIO_ESPECIAL` |
| motivo | VARCHAR(255) | obrigatório |

### `espaco_trabalho` (FR-003)
| Coluna | Tipo | Regras |
|---|---|---|
| nome | VARCHAR(80) | único |
| capacidade | SMALLINT | `CHECK (capacidade BETWEEN 1 AND 100)` |
| ativo | BOOL | |

### `feriado` (constituição IV; FR-030)
| Coluna | Tipo | Regras |
|---|---|---|
| data | DATE | único |
| descricao | VARCHAR(120) | |
| abrangencia | ENUM('NACIONAL','ESTADUAL','MUNICIPAL','PONTO_FACULTATIVO') | |

---

## 2. Programas, editais, modalidades, ações e documentos

### `programa` (FR-004)
`nome` (único), `descricao`, `ativo`.

### `edital` (FR-004, FR-006)
| Coluna | Tipo | Regras |
|---|---|---|
| programa_id | FK | |
| numero, ano | VARCHAR(20), SMALLINT | único (programa, número, ano) |
| link_publicacao | VARCHAR(500) | |
| vigencia_inicio, vigencia_fim | DATE | `CHECK (fim >= inicio)` |
| vagas_total | SMALLINT | ≥ 0 |
| vigencia_padrao_meses | TINYINT | |
| permite_renovacao | BOOL | |
| exige_pj_renovacao_pf | BOOL | art. 18 |
| idade_minima | TINYINT | |
| aceita_menores | BOOL | |

### `modalidade` (FR-005)
| Coluna | Tipo | Regras |
|---|---|---|
| edital_id | FK | |
| nome | VARCHAR(80) | único por edital |
| frequencia_min_dias_semana | TINYINT | 1–7 |
| carga_horaria_semanal_min | SMALLINT | minutos |
| vagas | SMALLINT | soma das modalidades ≤ `edital.vagas_total` (validado na aplicação) |

`modalidade_turno` (N:N): `modalidade_id`, `nome_turno`. Validação: a carga horária cabe nos turnos permitidos dentro do funcionamento vigente (FR-005).

### `acao` (FR-004A)
| Coluna | Tipo | Regras |
|---|---|---|
| nome | VARCHAR(120) | |
| organizacao_id | FK | instituição responsável |
| programa_id | FK nula | |
| periodo_inicio, periodo_fim | DATE | |
| vagas | SMALLINT | |

`acao_horario`: `acao_id`, `dia_semana`, `nome_turno` (dias e turnos de uso).

### `documento_normativo` (FR-007)
| Coluna | Tipo | Regras |
|---|---|---|
| tipo | ENUM('REGIMENTO','TERMO_AUTORIZACAO') | |
| identificacao | VARCHAR(120) | ex.: "Decreto nº 1846/2026" |
| versao | VARCHAR(20) | |
| vigente_desde | DATE | |
| arquivo_id / link | FK nula / VARCHAR | |
| texto_hash | CHAR(64) | SHA-256 do texto exibido no aceite |

Vigente = maior `vigente_desde` ≤ hoje por tipo.

---

## 3. Pessoas e organizações

### `pessoa` (FR-008, FR-010, FR-011, FR-014)
| Coluna | Tipo | Regras |
|---|---|---|
| nome_completo | VARCHAR(150) | |
| nome_social | VARCHAR(150) nulo | exibido no lugar do nome quando houver |
| cpf_cifrado 🔒 | BYTES | |
| cpf_hmac | CHAR(64) (hex) | **único**; busca exata |
| cpf_meio | CHAR(6) | dígitos 4–9, para a máscara `***.456.789-**` |
| nascimento_cifrado 🔒 | BYTES | |
| e_menor_ate | DATE | data em que completa 18 anos; permite consultas sem decifrar |
| email | VARCHAR(254) | **único** (normalizado em minúsculas) |
| telefone_cifrado 🔒 | BYTES | |
| perfil | ENUM('EMPREENDEDOR','STARTUP','AUTONOMO','ESTUDANTE','PESQUISADOR','AGENTE_INOVACAO','ALUNO_ACAO','REPRESENTANTE_INSTITUICAO') | |
| projeto_nome, projeto_descricao | VARCHAR(120), VARCHAR(500) | |
| foto_id | FK arquivo nula | |
| situacao_cadastro | ENUM('COMPLETO','AGUARDANDO_TERMO_RESPONSAVEL','RECUSADO','ANONIMIZADO') | |
| anonimizado_em | DATETIME nulo | |

### `termo_responsavel` (FR-011)
`pessoa_id`, `responsavel_nome`, `responsavel_cpf_hmac`, `responsavel_cpf_cifrado` 🔒 (BYTES), `parentesco`, `arquivo_id`, `registrado_em`, `registrado_por`.

### `organizacao` (FR-009)
| Coluna | Tipo | Regras |
|---|---|---|
| tipo | ENUM('EMPRESA','STARTUP','INSTITUICAO') | |
| cnpj | CHAR(14) | **único**, validado |
| razao_social, nome_fantasia | VARCHAR(150) | |
| email, telefone | VARCHAR | dados de PJ, sem cifra |
| projeto_nome, projeto_descricao | | |

### `vinculo_organizacao` (FR-009, edge case de desligamento)
| Coluna | Tipo | Regras |
|---|---|---|
| organizacao_id, pessoa_id | FK | |
| papel | ENUM('RESPONSAVEL','INTEGRANTE') | |
| inicio, fim | DATE, DATE nulo | desligar preenche `fim` e retira a indicação da pessoa nas autorizações da organização, na mesma data (§ 8) |

### `autorizacao_imagem` (FR-040)
`pessoa_id`, `autorizada_em`, `revogada_em` (nulo), `registrado_por`.

---

## 4. Autorizações

### `autorizacao` (FR-016, FR-023 a FR-027)
| Coluna | Tipo | Regras |
|---|---|---|
| titular_pessoa_id / titular_organizacao_id | FK | exatamente um preenchido (`CHECK`) |
| edital_id + modalidade_id **ou** acao_id | FK | `CHECK`: (modalidade não nula e ação nula) ou (ação não nula e modalidade nula) |
| inicio, fim | DATE | `CHECK (fim >= inicio)` |
| encerrada_em | DATE nulo | desistência (FR-027) |
| motivo_encerramento | VARCHAR(255) nulo | |
| renovada_de_id | FK nula | FR-025; a nova começa em `fim` da anterior + 1 dia |

### `revisao_modalidade` (FR-024)
`autorizacao_id`, `modalidade_anterior_id`, `modalidade_nova_id`, `efeito_em`, `motivo`, `aprovado_por`.

### `indicacao` — pessoa dentro de uma autorização (FR-017 a FR-022, FR-026)
| Coluna | Tipo | Regras |
|---|---|---|
| autorizacao_id, pessoa_id | FK | único (autorização, pessoa) |
| indicada_em, indicada_por | | |
| situacao_base | ENUM('AGUARDANDO_APROVACAO','RECUSADA','APROVADA','RETIRADA') | só fatos de decisão; o resto é calculado (research R10) |
| decidida_em, decidida_por, motivo_recusa | | |
| retirada_em | DATE nulo | substituição ou desligamento (FR-026) |
| ocupa_vaga | BOOL | mantido pela API, sem coluna gerada (portabilidade). `true` quando aprovada e não retirada; vira `false` na mesma transação de retirada, substituição, desistência, descredenciamento, revogação e **renovação** (na indicação antiga), e pelo `worker` no fim da vigência |
| renovada_de_id | FK nula | indicação da autorização anterior que originou esta (renovação, FR-025) |

**Contagem de vagas (FR-018)**: indicações com `ocupa_vaga = true` **e** autorização com `fim >= hoje`, agrupadas por modalidade (ou ação) e por edital. A segunda condição protege contra atraso do `worker`.

### `ocupacao_vigente` — uma autorização vigente por pessoa (FR-019; research R6)
| Coluna | Tipo | Regras |
|---|---|---|
| pessoa_id | FK | **chave primária** — garante no banco, em MySQL e PostgreSQL, que a pessoa só ocupa uma vaga vigente |
| indicacao_id | FK | **único** |
| desde | DATE | |

- Inserida na mesma transação que aprova a indicação; removida na mesma transação que recusa, retira, encerra (desistência), descredencia ou revoga.
- **Renovação (FR-025)**: na mesma transação que cria a nova autorização e copia as indicações, a linha da pessoa é **atualizada** (`indicacao_id` passa para a indicação da nova autorização; `desde` = início da nova) e a `ocupa_vaga` da indicação antiga vira `false`. A pessoa nunca fica sem linha nem com duas, e não é preciso esperar o fim da anterior. O acesso até o término da anterior continua calculado pela indicação antiga (a função `calcularSituacao` não consulta esta tabela).
- Fim de vigência por data: o `worker` remove as linhas de autorizações vencidas logo após a meia-noite, e a transação de nova indicação remove antes, para aquela pessoa, as linhas de autorizações já vencidas. Assim a chave nunca bloqueia quem já terminou. Linhas transferidas na renovação apontam para a nova indicação e não são removidas.
- Recurso provido recoloca a linha (se a vigência continuar e a pessoa não tiver outra vaga vigente).
- Uma pessoa só tem linha depois de **aprovada**: o impedimento no momento da indicação (`PESSOA_JA_EM_AUTORIZACAO_VIGENTE`) é checado pela aplicação, e a chave primária garante a regra na aprovação, mesmo sob concorrência.

### `aceite` (FR-020)
| Coluna | Tipo | Regras |
|---|---|---|
| indicacao_id | FK | |
| regimento_id, termo_id | FK documento_normativo | versões aceitas |
| forma | ENUM('ELETRONICO_TERMINAL','ELETRONICO_PORTAL','SEI') | |
| processo_sei | VARCHAR(30) nulo | obrigatório se `SEI` |
| codigo_confirmacao_hash | CHAR(64) nulo | eletrônico: prova do código por e-mail |
| ip_origem | VARCHAR(45) nulo | IPv4 ou IPv6 em texto |
| conduzido_por | FK servidor nulo | |
| situacao | ENUM('VALIDO','AGUARDANDO_APROVACAO_GESTOR','RECUSADO') | eletrônico nasce `VALIDO`; SEI nasce aguardando |
| decidido_por, decidido_em, motivo_recusa | | |
| responsavel_legal_aceite | BOOL | menores (FR-020) |

### `decisao_administrativa` (FR-028 a FR-032)
| Coluna | Tipo | Regras |
|---|---|---|
| tipo | ENUM('ADVERTENCIA','SUSPENSAO','DESCREDENCIAMENTO','RECURSO','REVOGACAO') | |
| indicacao_id / autorizacao_id | FK | pessoa (advertência, suspensão, descredenciamento) ou autorização inteira (revogação) |
| processo_sei | VARCHAR(30) | obrigatório |
| autoridade | VARCHAR(120) | obrigatório |
| data_decisao | DATE | obrigatório |
| fundamentacao | VARCHAR(1000) | obrigatório |
| efeito_inicio | DATE nulo | suspensão, descredenciamento, revogação |
| suspensao_dias | TINYINT nulo | `CHECK (suspensao_dias BETWEEN 5 AND 30)` quando `SUSPENSAO` |
| intimacao_em | DATE nulo | início do prazo de recurso |
| recurso_de_id | FK nula | recurso aponta para o descredenciamento |
| recurso_resultado | ENUM('PROVIDO','NAO_PROVIDO','PENDENTE') nulo | |
| fora_do_prazo | BOOL | calculado ao registrar (aviso, não bloqueio) |

---

## 5. Equipe, permissões e auditoria

### `servidor` (FR-033, FR-035)
`usuario` (único, minúsculas), `nome`, `email` (único), `ativo` (BOOL), `desativado_em`, `deve_trocar_senha` (BOOL), `tentativas_falhas`, `bloqueado_ate`.

O **bloqueio temporário por tentativas erradas** fica numa só fonte: as colunas `tentativas_falhas` e `bloqueado_ate` de `servidor`, gerenciadas pelo controlador de login da API (5 erros bloqueiam por 15 minutos; login correto zera). O Better Auth cuida de sessão e senha, não do bloqueio.

Tabelas de autenticação geridas pelo Better Auth via adaptador Prisma (`conta` com hash da senha, `sessao`, `verificacao`), ligadas a `servidor`. **Não há tabela de segundo fator**: a equipe não usa 2FA (constituição 3.0.1). Senha nunca sai da API nem aparece em log.

### `perfil` e `perfil_permissao` (FR-034)
`perfil`: `nome` (único), `sistema` (BOOL — perfis padrão).
`perfil_permissao`: `perfil_id`, `permissao` (código). Permissões da 001:

| Código | Padrão |
|---|---|
| `configurar_coworking` (funcionamento, exceções, espaços, feriados) | Administrador |
| `gerir_editais_acoes` (programas, editais, modalidades, ações, documentos) | Administrador |
| `gerir_perfis` (não removível do Administrador) | Administrador |
| `gerir_servidores` (criar, desativar, reativar contas, redefinir senha) | Administrador |
| `registrar_decisao` | Administrador |
| `importar_dados` *(adiada com a US7)*, `exportar_dados_pessoais`, `configurar_retencao` | Administrador |
| `ver_log_auditoria` | Administrador |
| `aprovar_indicacao`, `aprovar_aceite_sei`, `aprovar_mudanca_autorizacao` (revisão, renovação, substituição, desistência) | Autorizador |
| `cadastrar_pessoas` (pessoas e organizações, vínculos) | Atendimento, **Administrador** |
| `ver_ficha_completa` (ficha com dados completos, histórico e decisões; cada abertura é auditada) | **Administrador, Autorizador, Atendimento** |
| `emitir_autorizacao`, `registrar_aceite_terminal`, `registrar_termo_responsavel`, `registrar_autorizacao_imagem` | Atendimento |
| `consultar_situacao` (resumo, situação e foto) | Recepção, Atendimento, Autorizador, Administrador |

Recepção **não** recebe `ver_ficha_completa`.

### `servidor_perfil`
`servidor_id`, `perfil_id` (N:N). Regra: sempre ≥ 1 servidor ativo com `gerir_perfis` e ≥ 1 com `aprovar_indicacao` (FR-036), checado na transação.

### `registro_auditoria` (FR-039) — somente inserção
| Coluna | Tipo | Regras |
|---|---|---|
| ocorrido_em | DATETIME (UTC, milissegundos) | |
| servidor_id / pessoa_id_ator | FK nula | quem agiu (ou "Sistema") |
| acao | VARCHAR(60) | ex.: `pessoa.criar`, `pessoa.ver_ficha_completa`, `dados.exportar`, `retencao.eliminar` |
| entidade, entidade_id | VARCHAR(40), UUID | |
| antes, depois | JSON nulo | **sem** CPF, nascimento ou telefone em claro |
| requisicao_id | FK nula | exportações (FR-041) |

O usuário de banco da API tem só `INSERT` e `SELECT` nesta tabela (GRANT funciona igual em MySQL e PostgreSQL). **Eliminação dos logs pelo prazo de 5 anos e tratamento de dados pessoais dentro de `antes`/`depois`: adiados** (decisão de 2026-11-28); por ora nenhuma rotina elimina ou altera esta tabela.

---

## 6. LGPD, retenção, importação e arquivos

### `requisicao_dados` (FR-041)
`pessoa_id`, `tipo` (ACESSO, CORRECAO, PORTABILIDADE, TERCEIRO), `numero_protocolo`, `solicitante`, `registrada_em`, `atendida_em`.

### `regra_retencao` (FR-042)
| Tipo de dado | Prazo padrão (README) |
|---|---|
| CADASTRO_RECUSADO_OU_INCOMPLETO | 90 dias |
| MENOR_AGUARDANDO_TERMO | 30 dias |
| TERMO_RESPONSAVEL | vínculo + 5 anos |
| FOTO_ROSTO | mesmo prazo do cadastro |
| LOG_AUDITORIA | 5 anos (**registrado, não aplicado por ora**) |
Colunas: `tipo` (único), `prazo_dias`, `referencia` (texto), `atualizado_por`.

### `importacao_lote`, `importacao_linha` (FR-037, FR-038) — **adiadas (US7)**
Não criar a migração agora. Desenho mantido para quando a US7 voltar. Lote: `arquivo_id`, `enviado_por`, `expira_em` (24 h), `situacao` (PREVIA, CONFIRMADO, EXPIRADO). Linha: `numero`, `dados` (JSON cifrado 🔒), `erros` (JSON), `resultado` (VALIDA, INVALIDA, DUPLICADA, IMPORTADA, FALHOU).

### `arquivo`
`caminho` (no volume), `tipo_mime`, `tamanho`, `sha256`, `classificacao` (FOTO, TERMO, DOCUMENTO, IMPORTACAO), `elimina_apos` (DATE nula).

### `codigo_confirmacao`
`email_destino`, `finalidade` (ACEITE_TERMINAL; o login externo das features 002/008 usará o plugin de código por e-mail do Better Auth), `codigo_hash`, `expira_em` (10 min), `tentativas` (máx. 5), `usado_em`.

---

## 7. Situação calculada (research R10; FR-021, FR-022)

`calcularSituacao(indicacao, autorizacao, aceites, decisoes, hoje)` devolve `{ liberado, rotulo, motivo, mudaEm?, aceiteAtualizar }`. Ordem de avaliação:

1. Pessoa `ANONIMIZADO` ou `AGUARDANDO_TERMO_RESPONSAVEL` → **Sem acesso** (motivo).
2. Indicação `AGUARDANDO_APROVACAO` / `RECUSADA` / `RETIRADA` (e `retirada_em` ≤ hoje) → **Sem acesso**.
3. Revogação com `efeito_inicio` ≤ hoje → **Revogada**.
4. Descredenciamento com `efeito_inicio` ≤ hoje e sem recurso `PROVIDO` → **Descredenciada**.
5. `encerrada_em` ≤ hoje ou `fim` < hoje → **Encerrada**.
6. Nenhum aceite `VALIDO` de **qualquer versão** do Regimento e do Termo → **Aguardando aceite** (ou **Aguardando aprovação do gestor**, se o aceite SEI estiver pendente). Existindo aceite válido de versão anterior, segue adiante; se as versões aceitas não forem as vigentes, `aceiteAtualizar = true`.
7. `inicio` > hoje → **Aguardando início** (Sem acesso, com data).
8. Suspensão com `efeito_inicio` ≤ hoje < `efeito_inicio + suspensao_dias` → **Suspensa até** (último dia).
9. Senão → **Ativa / Acesso liberado** (+ turnos da modalidade ou da ação; revisões com `efeito_em` ≤ hoje trocam a modalidade).

Advertência não altera o resultado (FR-028). A função é pura e implementa os 9 passos desde a US3; as stories US4 e US5 apenas passam a alimentá-la com revisões, encerramentos e decisões. Cada passo tem teste unitário próprio. Na renovação, a indicação nova começa no passo 7 (Aguardando início) e a antiga segue até o fim.

## 8. Transições e responsáveis (resumo)

| De → Para | Quem (permissão) | FR |
|---|---|---|
| Indicação → Aguardando aprovação | `emitir_autorizacao` ou responsável da organização (portal, 008) | FR-017 |
| Aguardando aprovação → Aprovada / Recusada | `aprovar_indicacao` (trava a modalidade/ação com `SELECT … FOR UPDATE`, conta vagas, grava `ocupacao_vigente`) | FR-017, FR-018, FR-019 |
| Aprovada → aceite válido (eletrônico) | `registrar_aceite_terminal` + código da pessoa | FR-020 |
| Aprovada → aceite SEI pendente → válido/recusado | `registrar_aceite_terminal` → `aprovar_aceite_sei` | FR-020 |
| Revisão, substituição, desistência | `aprovar_mudanca_autorizacao` | FR-024, FR-026, FR-027 |
| Renovação (nova autorização, indicações copiadas, `ocupacao_vigente` e vaga transferidas) | `aprovar_mudanca_autorizacao` | FR-025, FR-019, FR-018 |
| Desligamento da pessoa da organização titular (retira a indicação na data) | `cadastrar_pessoas` | FR-009 |
| Advertência, suspensão, descredenciamento, recurso, revogação | `registrar_decisao` | FR-028 a FR-032 |
