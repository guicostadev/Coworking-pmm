# Visão do Produto — Coworking Público Impulso Maringá

> Documento de contexto que orienta todas as specs. Não contém requisitos testáveis: esses vivem em `specs/NNN-*/spec.md`.

**Status**: Rascunho | **Atualizado em**: 2026-11-28

---

## Contexto
O Espaço Coworking Público Impulso Maringá é operado pela **AMTECH** (Agência Maringaense de Tecnologia e Inovação, Prefeitura de Maringá-PR). É um espaço **compartilhado e gratuito**, que não gera vínculo contratual com os usuários, voltado a fomentar empreendedorismo, inovação e economia criativa no município. O uso pode estar ligado ao **Programa Impulso Maringá** e a editais próprios.

**Base normativa**
- Decreto nº 1846/2026, Regimento Interno → `specs/referencias/decreto-1846-2026-regimento.md`
- Editais de seleção e permanência → *pendente: anexar ao Projeto*
- Termo de Autorização de Uso → *pendente: anexar ao Projeto*
- Levantamento do controle de acesso biométrico v2.0 (fonte complementar) → `specs/referencias/controle-acesso-readme-v2.md`
- Protótipo "Coworking Maringá", agendamento e presenças (fonte complementar, abaixo do README) → `specs/referencias/prototipo-coworking-maringa.md`

**O Regimento é sempre a regra principal.** Em conflito com qualquer outra fonte, vale o Regimento.

## Problema
O regimento exige controles que são difíceis de fazer à mão: quem está autorizado e em qual modalidade, frequência mínima semanal, agendamento de áreas comuns, autorização prévia de visitantes e eventos, acompanhamento da evolução dos projetos e registro de ocorrências que podem levar a advertência, suspensão ou descredenciamento. Sem um sistema, isso fica em planilhas e no SEI, sem visão consolidada e com risco de tratamento desigual entre usuários.

## Proposta
Um sistema web para a equipe da AMTECH gerir usuários, autorizações de uso, frequência, reservas, visitantes e ocorrências, com uma área para o próprio usuário acompanhar sua situação, agendar áreas comuns e enviar relatórios do projeto.

## Personas

| Persona | Quem é | O que precisa |
|---|---|---|
| **Administrador** | Coordenação do espaço e do programa | Configurar funcionamento, editais, modalidades, perfis e retenção; cadastrar pessoas e organizações; registrar decisões; acompanhar indicadores |
| **Autorizador (gestor)** | Servidor designado para aprovar | Aprovar ou recusar inscrições, pessoas indicadas, aceites via SEI, visitas e reservas |
| **Atendimento** | Equipe no terminal interno | Cadastro presencial, indicações, aceites presenciais, termos de responsável |
| **Recepção** | Equipe na porta | Ocupação em tempo real, coleta de biometria, liberações manuais justificadas |
| **Autoridade competente** | Secretário(a) Municipal de Tecnologia e Inovação | Decidir penalidades com base no processo SEI; consultar histórico do usuário |
| **Usuário credenciado PF** | Empreendedor, autônomo, estudante, pesquisador ou agente de inovação | Saber sua situação, cumprir a frequência, agendar áreas comuns, entregar relatórios |
| **Responsável por organização** | Pessoa que representa uma startup ou empresa titular (a empresa em si não é usuária) | Indicar e substituir as pessoas que usarão o espaço, sujeitas à aprovação do gestor |
| **Aluno** | Participante de curso ou ação de instituição parceira | Usar o espaço nos dias e turnos do curso, durante o período dele |
| **Representante de instituição** | Pessoa indicada por instituição parceira | Indicar alunos e acompanhar a ação |
| **Visitante** | Convidado de um usuário ou da AMTECH | Entrar com autorização prévia, só por QR Code, sem biometria |

## Rastreabilidade: regimento → features

| Regra do Regimento | Feature |
|---|---|
| Uso gratuito; seleção por edital com critérios objetivos e públicos (art. 2º) | 001, 002 |
| Aceite do Regimento, edital e termo (arts. 3º e 26) | 001 |
| Vínculo a programas e editais (art. 4º) | 001, 002 |
| Perfis de usuários PF e PJ (art. 5º) | 001 |
| Acesso pessoal e intransferível (art. 6º) | 001, 003 |
| Visitantes com autorização prévia (art. 7º) | 005 |
| Modalidade de ocupação com frequência semanal e carga horária (art. 8º, par. único; art. 15) | 001, 003 |
| Dias, horários e turnos definidos pela Administração (arts. 10 e 11) | 001 |
| Áreas comuns com agendamento (art. 12, II) | 004 |
| Atividades e eventos da AMTECH (art. 12, IV) | 007 |
| Frequência mínima e atividades obrigatórias (arts. 14 a 16) | 003, 007 |
| Relatórios e evidências de evolução dos projetos (art. 17) | 007 |
| Exigência de PJ para continuidade ou renovação (art. 18) | 001 |
| Eventos e atividades coletivas só com autorização prévia (art. 19, IX) | 004 |
| LGPD e direito de imagem (arts. 22 e 23) | 001 |
| Advertência, suspensão de 5 a 30 dias, descredenciamento, prazos de 5 e 10 dias úteis (art. 24) | 001 (efeitos), 006 (processo) |
| Autorização precária, revogável por interesse público (art. 28) | 001 |

## Mapa de features
Ordem sugerida de especificação. Cada linha vira `specs/NNN-nome/` quando for iniciada.

| # | Feature | Resumo | Depende de | Status |
|---|---|---|---|---|
| 001 | Credenciamento e autorizações de uso | Funcionamento do espaço, programas, editais, modalidades, usuários PF/PJ, autorização de uso com aceite, situação de acesso, equipe e papéis, LGPD e imagem | — | **Em fechamento do MVP** (API, telas e testes das US1–US6 entregues em 2026-11-30; falta o aceite em homologação, T117/T118). Fora do MVP: US7 (importação de CSV), US8 (LGPD e retenção) e a tela do log de auditoria |
| 002 | Editais e inscrições | Inscrição pelo site (CPF + código por e-mail) com escolha de modalidade, classificação por critérios objetivos, aceite pelo gestor, resultado público, lista de espera | 001 | Confirmada; não iniciada |
| 003 | Controle de acesso e frequência | Biometria facial (por adaptador) e QR Code com antipassback, passagem na porta, modo offline, saída nunca bloqueada, liberação manual, check-in e check-out por reserva, faltas após tolerância, correção de presença com motivo, ocupação em tempo real, lista de evacuação, cálculo de frequência mínima por modalidade, alertas | 001, 004 | Não iniciada |
| 004 | Reservas de espaços, áreas comuns e eventos | Reserva de vaga em espaço por bloco de 1 hora, limitada aos turnos da modalidade, com regras parametrizáveis (limites por dia e semana, antecedência, cancelamento), chegada sem reserva, efeito de fechamentos e desativações (cancelamento e aviso), reserva noturna com lista de espera, autorização de eventos, modo evento | 001 | Não iniciada |
| 005 | Visitantes | Solicitação de visita, autorização prévia pelo gestor, QR Code de visita | 001, 003 | Não iniciada |
| 006 | Ocorrências e penalidades | Registro de ocorrência, vínculo ao processo SEI, controle de prazos em dias úteis, decisão, recurso e efeitos na autorização | 001 | Não iniciada |
| 007 | Acompanhamento de projetos e atividades | Convocação e entrega de relatórios e evidências, atividades obrigatórias e presença em capacitações | 001 | Não iniciada |
| 008 | Portal do usuário | Área logada: situação, frequência, agendamentos, visitantes, relatórios, integrantes (PJ) | 001, 003, 004 | Não iniciada |
| 009 | Relatórios, alertas e indicadores | Taxa de ocupação, horário de pico, tempo médio de uso, percentual de faltas, relatórios em planilha ou PDF por escopo, alertas configuráveis, aviso público de indisponibilidade, indicadores de transparência | 001, 003, 004 | Não iniciada |

**MVP sugerido (a confirmar)**: 001 + 002 + 003 + 004.

**Atenção sobre frequência**: o README define frequência só como "acesso dentro da janela autorizada". O Regimento (arts. 14 a 16) exige também acompanhar a frequência mínima da modalidade. Como o Regimento prevalece, a feature 003 faz as duas coisas, sem virar ponto eletrônico.

**Fora do escopo**: cobrança, pagamentos e nota fiscal (o espaço é gratuito); controle do terminal de ônibus no térreo; ponto eletrônico trabalhista; integração com CFTV; integração automática com o SEI no MVP (o sistema guarda o número do processo e do documento).

## Indicadores de sucesso do produto
- 100% das pessoas que entram no espaço têm autorização ativa ou autorização de visita registrada.
- Frequência de cada usuário calculada automaticamente, sem planilha paralela.
- Nenhum agendamento de área comum em conflito.
- Toda decisão que afeta um usuário rastreável até o processo SEI correspondente.

## Questões em aberto (nível de produto)
1. Edital do Programa Impulso Maringá: modalidades, frequência mínima, vagas, vigência e regras de renovação. Pedir o arquivo.
2. Modelo do Termo de Autorização de Uso. Pedir o arquivo.
3. Pendências herdadas do README: fornecedor da biometria (P01), retenção x tabela de temporalidade (P03), base legal (P04), resposta a incidentes (P10), formulário de direitos do titular (P12), indicadores de transparência (P14).
4. **Adiadas em 2026-11-28**: importação de CSV (feature 001, US7; esclarecer se o CSV traz a autorização de destino) e eliminação dos logs de auditoria pelo prazo de retenção (usuário de banco do worker, saneamento do JSON do log).

**Resolvidas em 2026-11-27**: alunos e representantes de instituição entram como participantes de ações, projetos ou cursos (art. 5º, III); colaboradores do terminal ficam para quando o Regimento os previr; inscrições no sistema, aceitas pelo gestor; acesso físico por biometria facial e QR Code; login externo com CPF + código por e-mail; hospedagem no datacenter da Prefeitura.

**Resolvidas em 2026-11-28 (analyze da 001)**: renovação antecipada transfere a vaga e a unicidade para a nova autorização; nova versão do Regimento não bloqueia o acesso ("aceite a atualizar"); permissão própria para a ficha completa e Administrador também cadastra pessoas e organizações; contagem de vagas definida.

## Glossário
- **AMTECH**: Agência Maringaense de Tecnologia e Inovação, que opera o espaço.
- **Administração**: a AMTECH e a autoridade competente, no papel de gestoras do espaço.
- **Programa**: política pública à qual o uso está ligado (ex.: Programa Impulso Maringá).
- **Edital**: instrumento que define vagas, modalidades, critérios de seleção e de permanência.
- **Modalidade de ocupação**: forma de uso escolhida na inscrição, com frequência semanal e carga horária (ex.: "3 dias por semana, turno da tarde").
- **Autorização de uso**: ato precário e gratuito que dá a um titular o direito de usar o espaço por um período, em uma modalidade. Formalizada pelo Termo de Autorização de Uso.
- **Titular**: pessoa física ou jurídica que recebe a autorização.
- **Pessoa autorizada / credenciado**: pessoa física com direito de acesso, pessoal e intransferível.
- **Situação de acesso**: se a pessoa pode ou não entrar no espaço naquele momento (ativa, suspensa, sem autorização).
- **Aceite a atualizar**: aviso de que a pessoa aceitou uma versão anterior do Regimento ou do Termo; não bloqueia o acesso.
- **Processo SEI**: processo administrativo eletrônico da Prefeitura onde tramitam intimações, manifestações e decisões.
- **Área comum**: ambiente agendável (sala de reunião, auditório, estúdio etc.).
- **Equipe**: servidores habilitados que usam o painel, com perfis Administrador, Autorizador, Atendimento ou Recepção.
- **Autorizador (gestor)**: perfil que aprova inscrições, pessoas indicadas, aceites via SEI, visitas e reservas.
- **Organização**: PJ titular ou de vínculo. Não é usuária; quem usa o espaço são as pessoas indicadas por ela.
