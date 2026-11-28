# Referência — Controle de Acesso Biométrico (README do levantamento v2.0)

> README do levantamento de requisitos do controle de acesso ao piso superior do Terminal Urbano (Coworking Público Impulso Maringá), anexado pelo usuário em 2026-11-27. Serve de fonte complementar: **em caso de conflito, prevalece o Regimento Interno (Decreto nº 1846/2026)**. A fonte oficial completa é o documento "Levantamento de Requisitos v2.0".

---


Sistema de gestão de acesso ao piso superior do Terminal Urbano de Maringá (Coworking Público Impulso Maringá), integrado a uma solução de biometria facial alugada.

> **Situação:** levantamento de requisitos concluído (versão 2.0 do documento de requisitos). Implementação ainda não iniciada.

---

## Sumário

- [Visão geral](#visão-geral)
- [Escopo](#escopo)
- [Perfis de usuário](#perfis-de-usuário)
- [Funcionalidades principais](#funcionalidades-principais)
- [Arquitetura e tecnologia](#arquitetura-e-tecnologia)
- [Integração com a biometria](#integração-com-a-biometria)
- [Privacidade e LGPD](#privacidade-e-lgpd)
- [Casos de uso](#casos-de-uso)
- [Pendências](#pendências)
- [Próximos passos](#próximos-passos)
- [Documentação](#documentação)

---

## Visão geral

O piso superior do Terminal Urbano passará a ter entrada controlada. O sistema é responsável por:

- cadastros, solicitações de visita e reservas;
- análise e autorização de acessos por funcionários designados;
- registro de entradas e saídas;
- relatórios, indicadores e alertas;
- governança dos dados pessoais conforme a LGPD.

O equipamento de biometria **apenas identifica a pessoa e aciona a porta**. As regras de quem pode entrar, quando e por quanto tempo ficam neste sistema, que é a fonte oficial dos dados.

"Frequência", neste projeto, significa verificar se o acesso ocorre dentro da janela de horário autorizada. **Não** é ponto eletrônico.

| Item | Descrição |
| --- | --- |
| Órgão demandante | Amitech – Agência Maringaense de Inovação e Tecnologia (Prefeitura de Maringá) |
| Local | Piso superior do Terminal Urbano de Maringá |
| Volume estimado | ~100 acessos por dia |
| Pontos de controle | 1 porta, com leitores na entrada e na saída |
| Identificação | Biometria facial ou QR Code individual enviado por e-mail |

## Escopo

**Dentro do escopo**

- Site responsivo para cadastro, solicitação de visita e reserva noturna.
- Terminal interno para cadastro presencial e operação da recepção.
- Controle de passagem na porta (entrada e saída).
- Painel de ocupação em tempo real, relatórios e alertas.
- Administração de perfis, calendário, alertas e retenção de dados.

**Fora do escopo**

- Controle do terminal de ônibus no piso térreo.
- Ponto eletrônico trabalhista.
- Cobrança financeira do coworking.
- Integração com CFTV.

### Horário de funcionamento (padrão, configurável)

| Dia | Períodos |
| --- | --- |
| Segunda a sexta | 8h–12h, 13h30–17h30 e 18h–22h (noturno somente com reserva) |
| Sábado | 8h–12h e 13h30–17h |
| Domingos e feriados | Fechado |

Nos intervalos, quem já está no local pode permanecer; novas entradas são bloqueadas.

## Perfis de usuário

**Quem acessa o espaço**

| Perfil | Tipo de acesso |
| --- | --- |
| Colaborador do terminal | Recorrente |
| Credenciado do coworking | Recorrente |
| Representante de instituição | Recorrente |
| Aluno | Recorrente, por período do curso |
| Visitante | Pontual, só por QR Code |

**Perfis internos (configuráveis)**

| Perfil | Papel |
| --- | --- |
| Administrador | Configura o sistema, consulta históricos, exporta dados mediante requisição |
| Autorizador | Aprova ou recusa cadastros, visitas e reservas |
| Atendimento | Cadastro presencial e registro de termos de consentimento |
| Recepção | Ocupação em tempo real, coleta de biometria, liberações manuais |

## Funcionalidades principais

- **Cadastro** pelo site ou pelo terminal interno, com CPF como identificador único e foto de rosto para conferência visual.
- **Fluxo de aprovação** por autorizadores designados, com definição de dias, horários e validade.
- **Termo de consentimento** obrigatório para menores de 18 anos.
- **Biometria facial** coletada só após a aprovação, na recepção; até lá, acesso por QR Code.
- **QR Code** individual por e-mail, revogável, com antipassback.
- **Reserva noturna** (18h–22h) com vagas configuráveis e lista de espera.
- **Modo evento**, com contagem de público sem coleta de dados pessoais.
- **Liberação manual** pela recepção, sempre com justificativa registrada.
- **Ocupação em tempo real** e lista de evacuação.
- **Relatórios** exportáveis em planilha ou PDF, limitados ao escopo de cada consumidor.
- **Alertas** configuráveis (acessos negados repetidos, pessoas após o fechamento, porta aberta, falha do equipamento).
- **Aviso público de indisponibilidade**, com motivo.

### Requisitos registrados

| Grupo | Quantidade |
| --- | --- |
| Requisitos funcionais | RF01 a RF27 |
| Regras de negócio | RN01 a RN19 |
| Requisitos de privacidade | RP01 a RP11 |
| Exigências para o fornecedor | TR01 a TR12 |
| Requisitos não funcionais | RNF01 a RNF15 |
| Casos de uso | UC01 a UC22 |

## Arquitetura e tecnologia

| Item | Definição |
| --- | --- |
| Empacotamento | Contêineres Docker (linguagem livre, desde que dockerizável) |
| Banco de dados | MySQL |
| Hospedagem | Datacenter da Prefeitura de Maringá |
| Autenticação interna | Domínio corporativo da Prefeitura, com verificação em duas etapas para administradores e autorizadores |
| Autenticação externa | CPF + código enviado ao e-mail (sem senha) |
| Interface externa | Site responsivo, sem aplicativo |
| Notificações | E-mail, em módulo isolado que permita incluir WhatsApp ou SMS no futuro |
| Acessibilidade | eMAG e WCAG |
| Desenvolvimento e manutenção | Equipe interna da Prefeitura |

### Comportamento em falhas

- **Sem comunicação com o servidor:** o equipamento decide com as autorizações já sincronizadas e envia os registros depois.
- **Falta de energia:** o sistema fica indisponível, **a saída é liberada automaticamente** e a entrada passa ao controle presencial da recepção.
- **Saída nunca é bloqueada.**

## Integração com a biometria

- Biometria **facial**, com detecção de prova de vida.
- Fornecedor a definir em contratação pública (Lei 14.133/2021).
- O sistema terá uma **camada de integração independente do fornecedor** (adaptador), para permitir a troca de equipamento sem reescrever o sistema.
- Exigências mínimas para o termo de referência (TR01 a TR12): API ou SDK documentado, eventos em tempo real, leitura de QR Code, modo offline, liberação da saída sem energia, armazenamento apenas de templates (nunca da imagem original), sem gravação contínua, suporte a antipassback e eliminação comprovada dos dados ao fim do contrato.

## Privacidade e LGPD

Dados biométricos são **dados pessoais sensíveis** (art. 11 da LGPD). Princípios adotados no projeto:

- Coleta mínima e finalidade exclusiva de controle de acesso e segurança.
- Visitantes **não** fornecem biometria.
- Consentimento do responsável legal para menores (art. 14).
- Prazos de retenção configuráveis e eliminação automática com registro em log.
- Log de auditoria para consultas, alterações e exportações de dados pessoais.
- Criptografia em trânsito e em repouso.
- Direitos do titular atendidos pelo formulário oficial da Prefeitura, com apoio do administrador do sistema.
- Requisições de terceiros apenas por requisição formal registrada.
- Elaboração de RIPD antes da operação.

### Prazos de retenção de referência

| Dado | Prazo padrão |
| --- | --- |
| Template biométrico | Até 30 dias após o fim do vínculo |
| Foto de rosto do cadastro | Mesmo prazo do cadastro |
| Cadastro de visitante | 90 dias após a visita |
| Cadastros recusados ou não concluídos | 90 dias |
| Cadastro de menor aguardando termo | 30 dias |
| Termo de consentimento do menor | Vínculo + 5 anos |
| Inscritos em eventos | 90 dias após o evento |
| Lista de espera da reserva noturna | Dia seguinte à data pretendida |
| Registros de entrada e saída | 12 meses |
| Logs de auditoria | 5 anos |

## Casos de uso

| ID | Caso de uso | Ator principal |
| --- | --- | --- |
| UC01 | Realizar pré-cadastro pelo site | Usuário |
| UC02 | Cadastrar pessoa no terminal interno | Atendimento |
| UC03 | Solicitar visita | Visitante |
| UC04 | Analisar cadastro ou solicitação | Autorizador |
| UC05 | Registrar termo de consentimento de menor | Atendimento |
| UC06 | Coletar biometria facial | Recepção |
| UC07 | Emitir e revogar QR Code | Sistema e administrador |
| UC08 | Reservar período noturno | Usuário cadastrado |
| UC09 | Registrar passagem na porta | Usuário e equipamento |
| UC10 | Liberar acesso manualmente | Recepção |
| UC11 | Operar modo evento | Administrador e recepção |
| UC12 | Consultar ocupação em tempo real | Recepção |
| UC13 | Receber alertas | Recepção e gestão |
| UC14 | Revogar acesso ao fim do vínculo | Sistema |
| UC15 | Autenticar usuário interno | Usuários internos |
| UC16 | Gerenciar perfis, permissões e autorizadores | Administrador |
| UC17 | Configurar calendário e horários | Administrador |
| UC18 | Configurar alertas e indicadores | Administrador |
| UC19 | Declarar indisponibilidade do sistema | Administrador |
| UC20 | Gerar e exportar relatórios | Administrador, instituições, coordenação |
| UC21 | Configurar retenção e eliminar dados | Administrador e sistema |
| UC22 | Atender direitos do titular e requisições de terceiros | Administrador |

O detalhamento de cada caso (fluxo principal, alternativos, exceções e regras) está no documento de requisitos.

## Pendências

| ID | Pendência | Responsável | Situação |
| --- | --- | --- | --- |
| P01 | Escolha do fornecedor da biometria facial | Amitech | Depende da contratação |
| P03 | Validar prazos de retenção com a tabela de temporalidade da Prefeitura | Amitech e DPO | Aguardando consulta |
| P04 | Confirmar a base legal do tratamento | DPO | Aguardando consulta |
| P10 | Plano de resposta a incidentes e notificação à ANPD | Amitech e DPO | Aguardando consulta |
| P12 | Ajustes no formulário de direitos do titular | DPO | Aguardando consulta |
| P14 | Indicadores exigidos pela legislação de transparência | Amitech e Controladoria | Aguardando consulta |

## Próximos passos

1. Tratar as pendências com os responsáveis indicados.
2. Validar o documento de requisitos com a Amitech, a TI e o encarregado (DPO).
3. Elaborar o RIPD e o aviso de privacidade.
4. Prototipar as telas e modelar os dados.
5. Preparar o termo de referência para a locação da biometria (TR01 a TR12).
6. Iniciar o desenvolvimento.

## Documentação

| Documento | Conteúdo |
| --- | --- |
| Levantamento de Requisitos v2.0 (Claude Docs) | Fonte oficial: requisitos, regras, LGPD, governança e casos de uso |
| `Requisitos_Controle_de_Acesso_Amitech_v2.0.docx` | Cópia de registro em Word |
| Anexo I | Termo de consentimento para menor de idade |
| Anexo II | Modelo de requisição formal de dados por terceiros |

---

*Projeto da Amitech – Prefeitura de Maringá. README gerado a partir do documento de requisitos v2.0.*
