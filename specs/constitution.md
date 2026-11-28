# Constituição do Projeto Coworking

> Princípios não negociáveis que todas as specs, planos, tarefas e código deste projeto devem respeitar. As etapas `plan`, `analyze` e `converge` verificam a aderência a este documento.

**Versão**: 3.0.1 | **Ratificada em**: 2026-11-27 | **Última emenda**: 2026-11-27

**Contexto**: sistema de gestão do Espaço Coworking Público Impulso Maringá, operado pela AMTECH (Prefeitura de Maringá-PR). Espaço de uso compartilhado e **gratuito**, regido pelo Decreto nº 1846/2026 (Regimento Interno), pelos editais e pelos Termos de Autorização de Uso. Ver `specs/referencias/decreto-1846-2026-regimento.md`.

**Hierarquia das fontes**: (1) Regimento Interno, sempre a regra principal; (2) editais e Termo de Autorização de Uso; (3) levantamento do controle de acesso biométrico v2.0 (`specs/referencias/controle-acesso-readme-v2.md`); (4) protótipo "Coworking Maringá" (`specs/referencias/prototipo-coworking-maringa.md`); (5) esta constituição e as specs. Em conflito, vale a fonte de nível mais alto. **Exceção técnica**: decisões de stack e arquitetura tomadas pelo responsável pelo produto e registradas nesta constituição prevalecem sobre o README e o protótipo.

---

## Princípios fundamentais

### I. Spec antes do código
- Nenhuma funcionalidade é implementada sem uma `spec.md` com status **Aprovada**.
- A spec descreve **o quê** e **por quê** (comportamento, regras, critérios de aceite), nunca **como** (frameworks, tabelas, endpoints). O "como" vive no `plan.md`.
- Ambiguidades são marcadas com `[NEEDS CLARIFICATION: ...]` e resolvidas na etapa `clarify`, antes do `plan`. Nenhuma suposição silenciosa: toda suposição vira item explícito em *Premissas*.
- Requisitos que decorrem de norma citam a fonte (ex.: "Regimento, art. 24, § 4º"), para que mudanças na norma sejam rastreáveis até a spec.
- Mudança de comportamento começa pela spec, não pelo código. Código divergente da spec é bug em um dos dois, nunca "documentação desatualizada".

### II. Fatias verticais, independentemente testáveis
- Cada feature é dividida em user stories priorizadas (P1, P2, P3…). Cada story precisa ser entregável, testável e demonstrável sozinha.
- As stories P1 formam o MVP da feature: se só elas forem entregues, a equipe da AMTECH já obtém valor.
- Tarefas são organizadas por story, para que uma story seja concluída de ponta a ponta (dados → regra → interface) antes da próxima.

### III. Testes guiados pelos critérios de aceite
- Cada cenário *Dado / Quando / Então* da spec vira pelo menos um teste automatizado.
- Regras críticas (situação da autorização de uso, cálculo de frequência, conflito de reservas, vagas, prazos em dias úteis, permissões) têm testes unitários escritos **antes** da implementação, e esses testes falham primeiro.
- Fluxos P1 têm testes end-to-end.
- PR que altera regra de negócio sem teste correspondente não é aceito.

### IV. Integridade de dados e do tempo
- Datas e horas são armazenadas em UTC e exibidas no fuso do espaço (`America/Sao_Paulo`). Regras de horário (funcionamento, turnos, reservas, vigências) são avaliadas nesse fuso.
- Prazos em dias úteis usam o calendário oficial de feriados e pontos facultativos do município, mantido no sistema.
- Garantias contra vaga ocupada em dobro, reserva em conflito e acesso de quem não tem autorização ativa são impostas no banco (constraints e transações), não apenas na interface.
- Toda alteração em autorizações de uso, situação de usuários, configurações do espaço e permissões gera registro de auditoria: quem, quando, o quê, valor anterior e novo.
- Registros com valor histórico (usuários, autorizações, frequência, decisões) são arquivados, não apagados, salvo o previsto no princípio V.

### V. Privacidade e LGPD no poder público
- O tratamento de dados pessoais segue a LGPD e o Regimento (arts. 22 e 23). Toda spec que introduz dado pessoal declara a finalidade e a base legal (em regra, a execução de política pública).
- Coletar apenas os dados necessários à finalidade do programa.
- CPF e documentos nunca aparecem em logs, URLs ou mensagens de erro. Na interface, o CPF é mascarado por padrão.
- Uso de imagem do usuário em divulgação exige autorização específica, opcional e revogável (Regimento, art. 23), registrada no sistema.
- O sistema atende aos direitos do titular (acesso, correção, portabilidade) e elimina ou anonimiza dados ao fim do prazo de guarda definido pela Administração, preservando o que a lei manda reter.

### VI. Impessoalidade, transparência e devido processo
- Critérios de seleção, permanência, frequência e vagas são objetivos, configurados de forma explícita e aplicados igualmente a todos (Regimento, art. 2º, parágrafo único). Nada de exceções "por fora" no código.
- **O sistema apoia, a autoridade decide.** O sistema pode calcular, sinalizar e alertar (ex.: frequência abaixo do mínimo), mas nunca aplica penalidade, cancelamento ou revogação de forma automática. Toda decisão que afeta o direito de uso registra a autoridade, a data, a fundamentação resumida e o número do processo SEI.
- O usuário sempre consegue saber a própria situação e o motivo dela.

### VII. Simplicidade primeiro (YAGNI)
- Duas aplicações, e só duas: **frontend** em Next.js e **backend (API)** em NestJS, cada uma organizada por módulos de domínio, num único repositório. Sem microsserviços, filas ou caches distribuídos até que um requisito mensurável os exija.
- Regras de negócio vivem **só no backend**. O frontend valida para dar retorno rápido, mas quem decide é a API.
- Banco portável: o sistema começa em MySQL e deve poder migrar para PostgreSQL. Recursos exclusivos de um banco só entram com equivalente documentado para o outro, e os testes de integração rodam nos dois.
- Nenhuma abstração especulativa ("um dia vamos precisar"). Toda complexidade extra é justificada na seção *Rastreamento de complexidade* do `plan.md`.
- Preferir bibliotecas maduras e serviços já usados pela Prefeitura a soluções caseiras (autenticação, e-mail, armazenamento de arquivos).

### VIII. Acessível e em pt-BR por padrão
- Interface em português do Brasil, com formatos locais (dd/mm/aaaa; 24h).
- Interfaces seguem eMAG e WCAG 2.2 nível AA, em linha com as exigências de acessibilidade para serviços públicos digitais (Lei Brasileira de Inclusão).
- O usuário externo usa um site responsivo, sem aplicativo.
- Toda interface usa o **Design System PMM** (Prefeitura de Maringá, v1.4.0 ou posterior): tokens, componentes `mn-`, tema claro e escuro. Nada de cores ou componentes soltos fora dele.
- Telas para o usuário do espaço são mobile-first; o painel da equipe é pensado para desktop, mas utilizável em tablet.

---

## Restrições técnicas

| Área | Decisão |
|---|---|
| Linguagem | TypeScript em modo `strict` |
| Frontend | Next.js (App Router), versão estável vigente, fixada no `plan.md` da feature 001 |
| Backend | NestJS (API REST documentada em OpenAPI), versão estável vigente, fixada no `plan.md` da feature 001 |
| Banco de dados | MySQL no início, com migração prevista para PostgreSQL (portabilidade obrigatória) |
| Empacotamento | Contêineres Docker |
| Acesso a dados | ORM com suporte a MySQL e PostgreSQL e migrações versionadas (escolha registrada no `research.md` da feature 001) |
| Validação | Schemas declarativos (Zod) num pacote compartilhado entre frontend e backend. Toda entrada é validada na API |
| Autenticação interna | Usuário e senha próprios do sistema, sem LDAP nem domínio corporativo; senha guardada com hash forte por biblioteca madura |
| Autenticação externa | CPF + código enviado ao e-mail, sem senha |
| Notificações | E-mail, em módulo isolado que permita incluir WhatsApp ou SMS depois |
| Biometria | Integração por camada adaptadora independente do fornecedor; o equipamento só identifica e aciona a porta, as regras ficam no sistema |
| Hospedagem | Datacenter da Prefeitura de Maringá; desenvolvimento e manutenção pela equipe interna |
| Segurança | Criptografia em trânsito e em repouso para dados pessoais |
| Testes | Unitários, integração e end-to-end; ferramentas definidas no `plan.md` da feature 001 |
| Qualidade | Lint e formatação automáticos; CI bloqueia merge com testes, lint ou typecheck falhando |

Mudar qualquer linha desta tabela exige emenda a esta constituição.

---

## Fluxo de desenvolvimento

1. **constitution**: este documento.
2. **specify**: cria `specs/NNN-nome/spec.md` com status *Rascunho*.
3. **clarify**: até 5 perguntas por rodada; respostas registradas na seção *Esclarecimentos* da spec. A spec passa a *Aprovada* quando não resta nenhum `[NEEDS CLARIFICATION]` e o responsável pelo produto aprova.
4. **plan**: `plan.md` e artefatos de design (`research.md`, `data-model.md`, `contracts/`, `quickstart.md`), incluindo o *Constitution Check*.
5. **checklist** (opcional): checklists de qualidade dos requisitos, aprovados por um revisor humano, nunca pelo agente que implementa.
6. **tasks**: `tasks.md` com tarefas por fase e por story; `[P]` marca as paralelizáveis.
7. **analyze**: verificação somente-leitura de consistência entre spec, plano, tarefas e constituição, antes de implementar.
8. **implement**: execução fase a fase.
9. **converge**: confere a implementação contra os artefatos e acrescenta tarefas para as lacunas, até não restar nenhuma.

### Ciclo de vida da spec
`Rascunho` → `Em esclarecimento` → `Aprovada` → `Em implementação` → `Entregue`

### Definição de Pronto (DoD) de uma story
- Todos os cenários de aceite cobertos por testes que passam.
- Typecheck, lint e testes verdes no CI.
- *Constitution Check* sem violações não justificadas.
- Migrações reversíveis, ou com plano de rollback documentado.
- Spec, plano e tarefas atualizados para refletir o que foi entregue.

### Convenções
- Features numeradas em sequência: `001-`, `002-`… A branch Git usa o mesmo nome da pasta da spec.
- IDs estáveis: `US#` (user stories), `FR-###` (requisitos funcionais), `SC-###` (critérios de sucesso), `T###` (tarefas). Depois que uma spec é aprovada, seus IDs nunca são reaproveitados.
- Commits e PRs citam os IDs que implementam, por exemplo: `feat(autorizacoes): T014 emissão de autorização [FR-016]`.

---

## Governança
- Esta constituição prevalece sobre qualquer outra prática ou preferência. Se uma spec ou um plano conflita com ela, ou o documento está errado, ou a constituição precisa de emenda.
- Normas superiores (leis, Decreto nº 1846/2026, editais) prevalecem sobre esta constituição. Mudança nessas normas dispara revisão das specs afetadas.
- Emendas: proposta escrita com motivação e impacto, aprovação do responsável pelo produto, nova versão e revisão das specs afetadas.
- Versionamento semântico: **MAJOR** remove ou redefine um princípio; **MINOR** adiciona princípio ou seção; **PATCH** corrige redação sem mudar o sentido.
- Violações justificadas são registradas no *Rastreamento de complexidade* do `plan.md`, com a alternativa mais simples rejeitada e o motivo.

## Histórico de emendas
| Versão | Data | Mudança |
|---|---|---|
| 3.0.0 | 2026-11-27 | Decisão do responsável pelo produto: frontend (Next.js) e backend (NestJS) separados; login por usuário e senha, sem LDAP; MySQL no início com migração prevista para PostgreSQL. Princípio VII redefinido (duas aplicações, regras só no backend, banco portável). Decisões técnicas do responsável pelo produto passam a prevalecer sobre README e protótipo. |
| 3.0.1 | 2026-11-27 | Decisão do responsável pelo produto: removida a verificação em duas etapas (2FA) da equipe interna; login por usuário e senha apenas. |
| 2.2.0 | 2026-11-27 | Protótipo "Coworking Maringá" incluído na hierarquia das fontes (abaixo do README). Design System PMM obrigatório nas interfaces. |
| 2.1.0 | 2026-11-27 | Restrições técnicas alinhadas ao levantamento do controle de acesso v2.0: MySQL no lugar de PostgreSQL, Docker, datacenter da Prefeitura, autenticação corporativa e externa, notificações, biometria por adaptador, eMAG. Incluída a hierarquia das fontes, com o Regimento como regra principal. |
| 2.0.0 | 2026-11-27 | Espaço definido como público e gratuito (Decreto nº 1846/2026). Removidos requisitos de dinheiro e pagamentos (antigo princípio IV redefinido); LGPD adaptada ao poder público; novo princípio VI (impessoalidade, transparência e devido processo); linha de pagamentos substituída por hospedagem. |
| 1.0.0 | 2026-11-27 | Versão inicial. |
