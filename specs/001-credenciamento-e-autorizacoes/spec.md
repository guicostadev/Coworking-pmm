# Especificação da Feature: Credenciamento e autorizações de uso

**Pasta / branch**: `001-credenciamento-e-autorizacoes`
**Criada em**: 2026-11-27 | **Atualizada em**: 2026-11-30
**Status**: Em implementação — API e telas das US1 a US6 e US8 entregues e verdes no CI (2026-11-30); falta executar o quickstart em homologação com a AMTECH (T117) para marcar como "Entregue" (aprovada em 2026-11-27 pelo responsável pelo produto; emendas das sessões 5, 6 e 7). **US7 (importação de CSV) adiada.**
**Entrada**: "Sistema de gestão do Coworking Público Impulso Maringá (AMTECH), espaço gratuito regido pelo Decreto nº 1846/2026. Primeira feature: a base de cadastro, com funcionamento do espaço, editais e modalidades de ocupação, pessoas e organizações, autorização de uso com aprovação e aceite do regimento, situação de acesso, equipe e perfis."

**Fontes, em ordem de prevalência**:
1. Regimento Interno (Decreto nº 1846/2026) → `specs/referencias/decreto-1846-2026-regimento.md`. Artigos citados como "art. X".
2. Levantamento do controle de acesso biométrico v2.0 → `specs/referencias/controle-acesso-readme-v2.md`. Itens citados como "README".
3. Protótipo "Coworking Maringá" → `specs/referencias/prototipo-coworking-maringa.md`. Itens citados como "protótipo".

---

## Cenários de usuário e testes *(obrigatório)*

### User Story 1 — Configurar funcionamento, edital e modalidades (Prioridade: P1)
A administração registra dias, horários e turnos de funcionamento, cadastra o programa e o edital vigente e define as modalidades de ocupação do edital, cada uma com frequência semanal mínima, carga horária e turnos.

**Por que esta prioridade**: toda autorização depende de um edital e de uma modalidade (art. 8º, parágrafo único; art. 15).

**Teste independente**: configurar o horário padrão, cadastrar um edital com 40 vagas e duas modalidades e vê-las como opções ao emitir uma autorização.

**Cenários de aceite**:
1. **Dado** um administrador autenticado, **quando** configura segunda a sexta com os turnos 8h–12h, 13h30–17h30 e 18h–22h (noturno só com reserva) e sábado com 8h–12h e 13h30–17h, domingos e feriados fechados (README), **então** o calendário do espaço mostra esses horários.
2. **Dado** o funcionamento configurado, **quando** o administrador registra fechamento em 24/12 com o motivo "ponto facultativo", **então** esse dia aparece fechado e o resto da semana não muda.
3. **Dado** um edital com 40 vagas, **quando** o administrador cria a modalidade "Residente 3x" com frequência mínima de 3 dias e 12 horas por semana, nos turnos da manhã e da tarde, **então** ela fica disponível para autorizações desse edital.
4. **Dado** uma modalidade com carga horária maior do que o funcionamento permite nos turnos escolhidos, **quando** o administrador tenta salvar, **então** o sistema recusa e explica a incompatibilidade.
5. **Dado** uma instituição parceira cadastrada, **quando** o administrador cria a ação "Curso de programação — turma 1", de 03/03 a 30/06, às terças e quintas à noite, com 25 vagas, **então** a ação fica disponível para autorizações, como alternativa ao edital (art. 5º, III).

### User Story 2 — Cadastrar pessoas e organizações (Prioridade: P1)
O atendimento cadastra pessoas no terminal interno, com perfil, projeto e foto de rosto para conferência visual. Também cadastra organizações (empresas, startups, instituições), que **não são usuárias**: são o vínculo das pessoas que as representam ou nelas trabalham. Qualquer pessoa ou organização é encontrada por nome, CPF, CNPJ, e-mail ou projeto.

**Por que esta prioridade**: o acesso é pessoal (art. 6º) e só pessoas previamente cadastradas usam o espaço (art. 5º, II). Uma empresa nunca entra no espaço; quem entra são as pessoas.

**Teste independente**: cadastrar uma startup com seu responsável e encontrá-la pelo CNPJ; cadastrar uma pessoa e encontrá-la pelo e-mail.

**Cenários de aceite**:
1. **Dado** o atendimento autenticado, **quando** cadastra uma pessoa com nome, CPF, data de nascimento, e-mail, telefone, perfil "estudante", projeto "App de caronas" e foto de rosto, **então** ela aparece na lista com a situação "Sem autorização".
2. **Dado** um CPF inválido ou já cadastrado, **quando** o atendimento tenta salvar, **então** o sistema recusa; se já existir, oferece abrir o cadastro existente.
3. **Dado** o cadastro de uma pessoa menor de 18 anos, **quando** o atendimento tenta salvá-lo, **então** ele fica "Aguardando termo do responsável" e a pessoa não pode ser incluída em autorizações até o termo de consentimento ser registrado (README; LGPD, art. 14).
4. **Dado** uma organização cadastrada, **quando** o atendimento indica uma pessoa cadastrada como responsável, **então** a ficha da organização mostra o responsável e a organização não aparece como usuária em nenhuma busca de acesso.
5. **Dado** uma pessoa já descredenciada ou com autorização revogada, **quando** sua ficha é aberta ou ela é indicada para nova autorização, **então** o sistema mostra um alerta com o histórico, sem bloquear.

### User Story 3 — Emitir autorização, aprovar pessoas e registrar aceite (Prioridade: P1)
A equipe emite a autorização de uso para um titular (pessoa ou organização), ligada a um edital e a uma modalidade. O titular indica as pessoas que usarão o espaço; cada pessoa indicada precisa ser **aprovada pelo gestor (Autorizador)**. Depois, cada pessoa aprovada faz o aceite do Regimento e do Termo, eletronicamente no sistema ou por processo SEI aprovado pelo gestor. Na recepção, qualquer pessoa da equipe vê quem pode entrar e por quê.

**Por que esta prioridade**: é o centro do sistema. O uso depende de autorização e de aceite integral das normas (arts. 3º e 26).

**Teste independente**: emitir uma autorização para uma startup, indicar duas pessoas, aprovar uma e recusar outra, registrar o aceite da aprovada e vê-la com "Acesso liberado", enquanto a recusada aparece com "Sem acesso".

**Cenários de aceite**:
1. **Dado** uma organização com responsável e a modalidade "Residente 3x" com vagas, **quando** a equipe emite a autorização de 01/02 a 31/07 e indica duas pessoas, **então** a autorização é criada e as duas ficam "Aguardando aprovação".
2. **Dado** uma pessoa "Aguardando aprovação", **quando** o Autorizador a aprova, **então** ela passa a "Aguardando aceite" e ocupa uma vaga; **quando** o Autorizador a recusa com motivo, **então** ela fica "Recusada" e não ocupa vaga.
3. **Dado** uma pessoa "Aguardando aceite", **quando** ela faz o aceite eletrônico do Regimento e do Termo vigentes no terminal interno, **então** o sistema registra versões, data e hora, e ela fica com acesso liberado a partir da data de início.
4. **Dado** uma pessoa "Aguardando aceite", **quando** a equipe informa que o aceite foi feito no SEI e registra o número do processo, **então** o aceite fica "Aguardando aprovação do gestor"; **quando** o Autorizador aprova, **então** o aceite vale como registrado.
5. **Dado** uma pessoa com acesso liberado, **quando** a recepção busca o nome ou CPF dela, **então** vê "Acesso liberado", com foto, modalidade, turnos e vigência.
6. **Dado** uma pessoa sem acesso, **quando** a recepção a busca, **então** vê "Sem acesso" e o motivo (sem autorização, aguardando aprovação, aguardando aceite, aguardando aprovação do gestor, aguardando termo do responsável, aguardando início, suspensa até tal data, encerrada, descredenciada, revogada ou recusada).
7. **Dado** uma modalidade sem vagas, **quando** o Autorizador tenta aprovar mais uma pessoa nela, **então** o sistema recusa e informa que não há vagas.
8. **Dado** uma pessoa já em uma autorização vigente, **quando** é indicada em outra, **então** o sistema recusa, porque o acesso é pessoal e único (art. 6º).
9. **Dado** a ação "Curso de programação — turma 1", **quando** a instituição indica um aluno e o Autorizador aprova e o aceite é registrado, **então** o aluno tem acesso liberado só nos dias e turnos do curso e só até 30/06.

### User Story 4 — Vigência, revisão de modalidade, renovação e substituição de pessoas (Prioridade: P2)
O gestor acompanha autorizações perto do fim, troca a modalidade quando necessário, registra desistências, renova autorizações respeitando o edital (inclusive a exigência de PJ, art. 18) e aprova substituições de pessoas indicadas pelo titular.

**Por que esta prioridade**: vigências duram meses; o primeiro valor vem de credenciar e conferir acesso.

**Teste independente**: deixar uma autorização vencer e ver o encerramento automático; renovar outra e ver o bloqueio quando o edital exige PJ.

**Cenários de aceite**:
1. **Dado** uma autorização ativa até 31/07, **quando** chega 01/08 no fuso do espaço, **então** ela fica "Encerrada" e suas pessoas passam a "Sem acesso".
2. **Dado** autorizações que terminam nos próximos 30 dias, **quando** o gestor abre o painel, **então** vê a lista delas.
3. **Dado** uma autorização em "Residente 3x", **quando** o gestor registra revisão para "Residente 5x" a partir de 01/04, com motivo, **então** a nova modalidade vale nessa data e o histórico guarda as duas.
4. **Dado** um edital que exige PJ para renovar autorizações de pessoa física, **quando** o gestor tenta renovar a autorização de uma pessoa sem organização vinculada, **então** o sistema bloqueia e explica a exigência.
5. **Dado** uma organização titular, **quando** o responsável indica a saída de uma pessoa e a entrada de outra, **então** a que sai perde o acesso na data informada e a nova fica "Aguardando aprovação".
6. **Dado** uma autorização ativa, **quando** o gestor registra a desistência do titular, **então** ela é encerrada na data e as vagas são liberadas.
7. **Dado** uma autorização ativa até 31/07 com pessoas com acesso liberado, **quando** o gestor a renova em 15/07 (antes do fim), **então** a nova autorização começa em 01/08, as pessoas continuam autorizadas sem lacuna e sem nova aprovação, a vaga de cada pessoa passa para a nova autorização e até 31/07 o acesso segue pela anterior.

### User Story 5 — Registrar decisões administrativas (Prioridade: P2)
O administrador registra as decisões da autoridade competente tomadas no processo SEI: advertência, suspensão, descredenciamento, resultado de recurso e revogação por interesse público. O sistema aplica os efeitos no acesso, mas nunca decide sozinho.

**Por que esta prioridade**: penalidades são raras, mas precisam refletir no acesso imediatamente (art. 24, §§ 5º e 8º).

**Teste independente**: registrar uma suspensão de 10 dias e ver a pessoa sem acesso no período e com acesso de volta no dia seguinte.

**Cenários de aceite**:
1. **Dado** uma pessoa com acesso liberado, **quando** o administrador registra advertência formal com processo SEI, data e fundamentação, **então** ela aparece no histórico e o acesso continua liberado.
2. **Dado** uma pessoa com acesso liberado, **quando** o administrador registra suspensão de 10 dias a partir de 05/02, **então** ela fica "Sem acesso — suspensa até 14/02" e volta a "Acesso liberado" em 15/02.
3. **Dado** o formulário de suspensão, **quando** o administrador informa 3 ou 31 dias, **então** o sistema recusa, porque o regimento prevê de 5 a 30 dias (art. 24, § 4º).
4. **Dado** uma pessoa com acesso liberado, **quando** o administrador registra descredenciamento com data de efeito, **então** ela fica "Descredenciada", a vaga é liberada e o sistema mostra o prazo de recurso de 10 dias úteis (art. 24, § 14).
5. **Dado** um descredenciamento com recurso provido, **quando** o administrador registra o resultado, **então** a pessoa volta à situação anterior, se a vigência continuar.
6. **Dado** uma autorização ativa, **quando** o administrador registra revogação por interesse público com justificativa (art. 28), **então** ela fica "Revogada" a partir da data informada.
7. **Dado** qualquer decisão, **quando** falta processo SEI, autoridade, data ou fundamentação, **então** o sistema não salva.

### User Story 6 — Equipe e perfis internos (Prioridade: P2)
O administrador cria as contas dos servidores no próprio sistema (usuário e senha) e atribui a cada um um perfil. Os perfis padrão são Administrador, Autorizador, Atendimento e Recepção (README), e o administrador pode criar outros e ajustar as permissões de cada um (protótipo).

**Por que esta prioridade**: no início um administrador que também é autorizador consegue operar.

**Teste independente**: habilitar uma pessoa como Atendimento, confirmar que ela cadastra pessoas e emite autorizações mas não aprova nem registra decisões, e depois desabilitá-la.

**Cenários de aceite**:
1. **Dado** um servidor sem conta, **quando** o administrador cria a conta dele com nome de usuário, e-mail e perfil Autorizador, **então** o servidor recebe uma senha provisória, é obrigado a trocá-la no primeiro acesso.
2. **Dado** um usuário Atendimento, **quando** tenta aprovar pessoas, registrar decisão ou alterar edital, **então** o acesso é negado.
3. **Dado** um usuário Recepção, **quando** consulta uma pessoa, **então** vê a situação de acesso e a foto, mas não altera cadastros nem autorizações.
4. **Dado** um usuário habilitado com sessão aberta, **quando** o administrador o desabilita, **então** a sessão é encerrada e novos logins são recusados.
5. **Dado** que só há um administrador ativo, **quando** ele tenta retirar o próprio perfil, **então** o sistema impede e explica o motivo.
6. **Dado** o administrador na matriz de permissões, **quando** cria o perfil "Auditoria" só com "ver log de auditoria", **então** quem recebe esse perfil vê apenas o log, e a criação fica registrada no log.
7. **Dado** um servidor que esqueceu a senha, **quando** pede a redefinição pelo link enviado ao e-mail dele, **então** define uma nova senha forte e as sessões anteriores são encerradas.

### User Story 7 — Importar cadastros de planilha (Prioridade: P3) — **ADIADA**
> **Adiada em 2026-11-28** por decisão do responsável pelo produto: será tratada no futuro. Fica fora da entrega atual da 001; IDs, requisitos e cenários abaixo permanecem reservados. Pendente de esclarecimento antes de retomar: se o CSV traz a autorização de destino (FR-037 fala em indicações; a US2 diz que todo cadastro nasce "Sem autorização").

O administrador importa pessoas e organizações já atendidas a partir de um CSV no modelo do sistema, vendo os erros antes de confirmar. As pessoas importadas entram como indicadas e passam pela aprovação do Autorizador como qualquer outra.

**Por que esta prioridade**: as inscrições serão feitas no sistema (feature 002); a importação serve só para a carga inicial.

**Teste independente**: importar 20 linhas (2 com erro) e conferir que as 18 válidas são criadas e as 2 inválidas aparecem com o motivo.

**Cenários de aceite**:
1. **Dado** um CSV no modelo, **quando** o administrador o envia, **então** vê uma pré-visualização com as linhas válidas e as inválidas com o motivo, sem nada gravado.
2. **Dado** a pré-visualização, **quando** ele confirma, **então** só as linhas válidas são gravadas, cada uma por inteiro, e o relatório final pode ser baixado.
3. **Dado** uma linha com CPF já existente, **quando** o arquivo é validado, **então** a linha é marcada como duplicada e não é importada.

### User Story 8 — Dados pessoais, imagem e retenção (Prioridade: P3)
A equipe registra se a pessoa autoriza o uso de sua imagem em divulgações (art. 23), atende pedidos de acesso e correção, e o sistema elimina dados ao fim dos prazos de retenção configurados.

**Por que esta prioridade**: é obrigação legal (art. 22), mas os pedidos são raros no início.

**Teste independente**: registrar e depois revogar a autorização de imagem de uma pessoa; exportar seus dados; ver um cadastro recusado ser eliminado após o prazo configurado.

**Cenários de aceite**:
1. **Dado** uma pessoa, **quando** a equipe registra que ela autoriza o uso de imagem, **então** a ficha mostra a data; **quando** a pessoa revoga, **então** a ficha mostra a revogação e ela entra na lista "não autoriza imagem".
2. **Dado** uma requisição registrada, **quando** o administrador exporta os dados de uma pessoa, **então** recebe um arquivo legível por máquina e a exportação fica no log de auditoria.
3. **Dado** um cadastro recusado há mais de 90 dias, **quando** a rotina de retenção roda, **então** os dados pessoais são eliminados e a eliminação fica registrada no log.

### Casos de borda
- Suspensão que passa do fim da vigência: a autorização termina no fim normal; a suspensão não prorroga a vigência.
- Nova versão do Regimento ou do Termo: autorizações seguem valendo e o acesso **não é bloqueado**; quem aceitou versão anterior aparece com o aviso "aceite a atualizar" (a situação de acesso continua "Acesso liberado").
- Pessoa física que formaliza PJ durante a vigência: a organização é vinculada sem perder histórico; a renovação pode ser feita em nome dela.
- Pessoa abaixo da idade mínima do edital: não pode ser indicada.
- Menor que completa 18 anos durante a vigência: segue autorizado; o termo do responsável fica guardado pelo prazo de retenção.
- Pessoa que deixa a organização titular: perde o acesso por aquela autorização na data do desligamento.
- Organização titular sem nenhuma pessoa aprovada: a autorização existe, mas ninguém tem acesso por ela.
- Mudança de horário com autorizações ativas: as autorizações não mudam; o novo horário vale a partir da data informada.
- Recurso registrado depois de 10 dias úteis: o sistema avisa que está fora do prazo, mas registra, porque a decisão é da autoridade.
- Edital encerrado com autorizações ativas: elas seguem até o próprio término; não se emitem novas.
- Aceite via SEI recusado pelo gestor: a pessoa volta a "Aguardando aceite", com o motivo registrado.
- Renovação feita antes do fim da vigência: ver FR-025 e US4, cenário 7.

---

## Requisitos *(obrigatório)*

### Requisitos funcionais

**Espaço e funcionamento**
- **FR-001**: O sistema DEVE atender um único espaço: o Coworking Público Impulso Maringá, operado pela AMTECH.
- **FR-002**: O sistema DEVE permitir configurar dias, turnos com horário de início e fim, turnos que exigem reserva (ex.: noturno) e exceções por data (feriados, fechamentos, horários especiais) para todo o coworking ou para um espaço específico, sempre com motivo, e com data a partir da qual cada mudança vale. O padrão inicial é o horário do README (arts. 10 e 11; protótipo). O efeito de fechamentos sobre reservas é tratado na feature 004.
- **FR-003**: O sistema DEVE permitir cadastrar os espaços de trabalho com nome, capacidade em pessoas e situação (ativo ou inativo). A capacidade do coworking é a soma das vagas dos espaços ativos (protótipo).

**Programas, editais e modalidades**
- **FR-004**: O sistema DEVE permitir cadastrar programas (ex.: Programa Impulso Maringá) e editais, com número, ano, link da publicação, vigência e vagas (arts. 2º e 4º). As inscrições são feitas no próprio sistema (feature 002) e só valem depois de aceitas pelo gestor.
- **FR-004A**: O sistema DEVE permitir cadastrar ações, projetos e cursos vinculados ao espaço (ex.: turma de curso de uma instituição parceira), com nome, instituição responsável, período, dias e turnos de uso e vagas (art. 5º, III). Uma ação faz o papel de edital e modalidade para as autorizações ligadas a ela.
- **FR-005**: O sistema DEVE permitir cadastrar as modalidades de ocupação de cada edital, com nome, frequência semanal mínima (dias), carga horária semanal (horas), turnos e vagas, e DEVE recusar modalidades incompatíveis com o funcionamento (art. 8º, parágrafo único; art. 15).
- **FR-006**: O sistema DEVE permitir configurar por edital: vigência padrão, se permite renovação, se a renovação de pessoa física exige PJ (art. 18), idade mínima e se aceita menores de 18 anos.
- **FR-007**: O sistema DEVE manter as versões do Regimento Interno e do Termo de Autorização de Uso (ato, início de vigência, link ou arquivo), com uma versão vigente por vez.

**Pessoas e organizações**
- **FR-008**: O sistema DEVE permitir cadastrar pessoa com nome completo, nome social (opcional), CPF como identificador único, data de nascimento, e-mail, telefone, perfil (empreendedor, startup, profissional autônomo, estudante, pesquisador, agente de inovação, conforme o art. 5º, I; aluno de ação ou curso e representante de instituição, conforme o art. 5º, III), projeto ou negócio e foto de rosto para conferência visual (README).
- **FR-009**: O sistema DEVE permitir cadastrar organizações (PJ) do tipo empresa, startup ou instituição parceira (universidade, escola, entidade), com CNPJ, razão social, nome fantasia, contato e projeto, e vincular pessoas como responsável ou integrantes. Organizações NÃO são usuárias: não têm acesso ao espaço nem situação de acesso.
- **FR-010**: O sistema DEVE validar CPF e CNPJ e impedir duplicidade de CPF, CNPJ e e-mail de pessoa.
- **FR-011**: Cadastro de pessoa menor de 18 anos DEVE ficar "Aguardando termo do responsável" até o registro do termo de consentimento do responsável legal; sem ele, a pessoa não pode ser indicada (README; LGPD, art. 14).
- **FR-012**: O sistema DEVE permitir buscar pessoas e organizações por nome, CPF, CNPJ, e-mail ou projeto, e filtrar por situação de acesso, edital, modalidade e perfil.
- **FR-013**: O sistema DEVE exibir a ficha da pessoa e da organização com dados, vínculos, autorizações, decisões e histórico. A ficha completa exige permissão própria (ver FR-034) e cada abertura fica no log.
- **FR-014**: O sistema DEVE exibir o CPF mascarado nas listas e na busca; completo só na ficha.
- **FR-015**: O sistema DEVE alertar, sem bloquear, quando uma pessoa ou organização com histórico de descredenciamento ou revogação é aberta ou indicada.

**Autorizações de uso**
- **FR-016**: O sistema DEVE permitir emitir autorização de uso para um titular (pessoa ou organização), ligada a um edital e uma modalidade **ou** a uma ação (FR-004A), com data de início e término (padrão: vigência do edital ou período da ação). Quando ligada a uma ação, o acesso vale só nos dias e turnos dela.
- **FR-017**: A autorização DEVE cobrir só as pessoas indicadas pelo titular (o responsável, no caso de organização; a própria pessoa, no caso de pessoa física). Cada pessoa indicada DEVE ser aprovada ou recusada, com motivo, pelo Autorizador.
- **FR-018**: Cada pessoa aprovada ocupa uma vaga; o sistema DEVE impedir aprovações acima das vagas da modalidade e do edital. A vaga é contada enquanto a pessoa está aprovada, não foi retirada e a autorização não terminou; deixam de contar (liberam a vaga) a retirada ou substituição, a desistência, o fim da vigência, o descredenciamento e a revogação. Na renovação a vaga passa para a nova autorização (FR-025).
- **FR-019**: Uma pessoa só pode estar em uma autorização vigente por vez (art. 6º). A renovação é a única forma de a mesma pessoa passar de uma autorização para outra sem esperar o fim da anterior (FR-025).
- **FR-020**: Cada pessoa aprovada DEVE registrar o aceite do Regimento e do Termo vigentes de uma destas formas (arts. 3º e 26):
  - **eletrônico no sistema**, com versões, data e hora (no terminal interno nesta feature; pelo portal na feature 008);
  - **via SEI**, com o número do processo SEI, ficando pendente até a aprovação do Autorizador.
  Para menores, o aceite inclui o do responsável legal. Quando surgir nova versão do Regimento ou do Termo, o aceite anterior continua valendo e a pessoa fica marcada como "aceite a atualizar", sem perder o acesso.
- **FR-021**: O sistema DEVE controlar a situação de cada pessoa na autorização: Aguardando aprovação, Recusada, Aguardando aceite, Ativa, Suspensa, Encerrada, Descredenciada e Revogada. Mudanças por data ocorrem no fuso do espaço.
- **FR-022**: O sistema DEVE mostrar, para qualquer pessoa, a situação de acesso ("Acesso liberado" ou "Sem acesso"), com motivo, foto e, quando houver, a data em que muda, e o aviso "aceite a atualizar" quando existir. Só tem acesso liberado quem está Ativa em uma autorização vigente.
- **FR-023**: O sistema DEVE encerrar automaticamente as autorizações no fim da vigência e listar as que terminam nos próximos 30 dias.
- **FR-024**: O sistema DEVE permitir registrar revisão de modalidade com data de efeito e motivo, preservando o histórico (art. 15, parágrafo único).
- **FR-025**: O sistema DEVE permitir renovar uma autorização a partir da anterior, respeitando o edital, inclusive a exigência de PJ (art. 18). A renovação pode ser feita antes do fim da vigência: a nova autorização começa no dia seguinte ao término da anterior, as pessoas ainda aprovadas e não retiradas (exceto descredenciadas ou revogadas) passam à nova sem nova fila, a vaga e a unicidade de autorização vigente (FR-019) passam para a nova autorização, e o acesso até o término segue pela anterior. A decisão de renovar é do Autorizador.
- **FR-026**: O sistema DEVE permitir ao titular substituir pessoas indicadas: a que sai perde o acesso na data informada; a que entra passa pela aprovação do Autorizador.
- **FR-027**: O sistema DEVE permitir registrar desistência do titular, encerrando a autorização e liberando as vagas.

**Decisões administrativas**
- **FR-028**: O sistema DEVE permitir registrar advertência formal, sem efeito no acesso (art. 24, I e § 2º).
- **FR-029**: O sistema DEVE permitir registrar suspensão de 5 a 30 dias corridos, com data de início, bloqueando o acesso no período e restabelecendo-o no dia seguinte ao fim, se a vigência continuar (art. 24, §§ 4º e 5º).
- **FR-030**: O sistema DEVE permitir registrar descredenciamento com data de efeito, liberando a vaga, mostrando o prazo de recurso de 10 dias úteis e registrando recurso e resultado; recurso provido restabelece a situação anterior se a vigência continuar (art. 24, §§ 6º a 8º e § 14).
- **FR-031**: O sistema DEVE permitir registrar revogação por interesse público, com justificativa e data de efeito (art. 28).
- **FR-032**: Toda decisão DEVE ter processo SEI, autoridade, data e fundamentação resumida. O sistema NÃO DEVE aplicar nenhuma decisão por conta própria.

**Equipe e perfis internos**
- **FR-033**: Somente servidores com conta ativa DEVEM acessar o painel, com **usuário e senha do próprio sistema** (sem LDAP ou domínio corporativo), senha forte, troca obrigatória da senha provisória no primeiro acesso, bloqueio temporário após tentativas erradas, redefinição pelo administrador ou por link enviado ao e-mail do servidor, sem verificação em duas etapas (decisão do responsável pelo produto, que prevalece sobre o README).
- **FR-034**: Os perfis internos DEVEM ser configuráveis: o Administrador cria perfis e marca as permissões de cada um numa matriz (README; protótipo). O perfil Administrador nunca perde a permissão de gerir perfis. O sistema vem com estes perfis padrão:
  - **Administrador**: configura espaço, editais, modalidades, documentos, perfis e retenção; cadastra pessoas e organizações; vê a ficha completa; registra decisões administrativas; importa e exporta dados.
  - **Autorizador (gestor)**: aprova ou recusa pessoas indicadas, aceites via SEI, revisões, renovações, substituições e desistências; vê a ficha completa.
  - **Atendimento**: cadastra pessoas e organizações, vê a ficha completa, emite autorizações, registra indicações, aceites eletrônicos presenciais, termos de responsável e autorizações de imagem.
  - **Recepção**: consulta a situação de acesso e a foto; não altera cadastros nem autorizações e não vê a ficha completa.
  Uma pessoa da equipe pode ter mais de um perfil. Toda mudança de permissão fica no log de auditoria.
- **FR-035**: Administradores DEVEM poder criar contas de servidores, desativá-las, reativá-las, redefinir senhas e alterar perfis; desativar encerra as sessões abertas.
- **FR-036**: O sistema DEVE manter sempre pelo menos um Administrador e um Autorizador ativos.

**Importação** *(adiada; ver US7)*
- **FR-037**: O sistema DEVE fornecer um modelo de CSV e permitir importar pessoas, organizações, vínculos e indicações para autorizações, com pré-visualização e validação linha a linha; pessoas importadas entram como "Aguardando aprovação". *(Adiado.)*
- **FR-038**: Cada linha DEVE ser gravada por inteiro ou não ser gravada; o relatório final lista as não importadas e o motivo. *(Adiado.)*

**Auditoria, dados pessoais e imagem**
- **FR-039**: O sistema DEVE registrar em log de auditoria toda criação, alteração, consulta a ficha completa, exportação e eliminação de dados pessoais, além de mudanças em configurações, editais, autorizações, decisões e perfis, com autor, data e hora, valores anteriores e novos (README).
- **FR-040**: O sistema DEVE registrar, separada e opcionalmente, a autorização de uso de imagem de cada pessoa, com data, revogável a qualquer momento (art. 23).
- **FR-041**: O sistema DEVE permitir exportar os dados pessoais de uma pessoa em formato legível por máquina, vinculado a uma requisição registrada (README).
- **FR-042**: O sistema DEVE permitir configurar prazos de retenção por tipo de dado e eliminar automaticamente os dados vencidos, registrando a eliminação no log. Padrões iniciais (README, sujeitos à tabela de temporalidade): cadastros recusados ou não concluídos, 90 dias; cadastro de menor aguardando termo, 30 dias; termo de consentimento do menor, vínculo + 5 anos; foto de rosto, mesmo prazo do cadastro; logs de auditoria, 5 anos. **A eliminação dos próprios logs de auditoria fica para o futuro** (decisão de 2026-11-28): o prazo é registrado, mas a rotina não elimina logs por ora.

### Entidades-chave
- **Configuração do coworking**: funcionamento, turnos, turnos com reserva, exceções por data.
- **Espaço de trabalho**: nome, capacidade em pessoas, ativo ou inativo.
- **Perfil interno**: nome e conjunto de permissões.
- **Programa** e **Edital**: vigência, vagas e regras (renovação, PJ, idade mínima, menores).
- **Modalidade de ocupação**: frequência mínima, carga horária, turnos, vagas.
- **Documento normativo**: versão do Regimento ou do Termo.
- **Pessoa**: única usuária do espaço; identificação, contato, perfil, projeto, foto.
- **Organização**: PJ titular ou de vínculo; não é usuária; tem responsável e integrantes.
- **Termo do responsável**: consentimento do responsável legal de um menor.
- **Autorização de uso**: titular, edital, modalidade, vigência, histórico.
- **Pessoa indicada**: ligação entre autorização e pessoa, com situação, aprovação e período.
- **Aceite**: pessoa, documentos e versões, forma (eletrônico ou SEI), data, aprovação do gestor quando via SEI.
- **Decisão administrativa**: tipo, processo SEI, autoridade, data, fundamentação, efeito.
- **Autorização de imagem**, **Servidor habilitado** (perfis), **Registro de auditoria**, **Regra de retenção**.

---

## Finalidade e base legal *(constituição, princípio V; pendente de confirmação do DPO)*
| Dado pessoal | Finalidade | Base legal proposta |
|---|---|---|
| Nome, CPF, nascimento, e-mail, telefone, perfil e projeto | Identificar quem pode usar o espaço e conferir a autorização (arts. 5º e 6º) | Execução de política pública (LGPD, art. 7º, III e art. 23) |
| Foto de rosto | Conferência visual na recepção | Execução de política pública; coleta restrita ao necessário |
| Dados de menores e termo do responsável | Permitir o uso por menor com consentimento do responsável | LGPD, art. 14 (consentimento específico do responsável) |
| Autorização de imagem | Divulgação do programa (art. 23 do Regimento) | Consentimento, opcional e revogável |
| Decisões administrativas e log de auditoria | Devido processo, rastreabilidade e segurança | Cumprimento de obrigação legal e execução de política pública |
| Dados de servidores (usuário, nome, e-mail) | Controle de acesso ao painel e responsabilização | Execução de política pública; legítimo interesse da Administração na segurança |

---

## Critérios de sucesso *(obrigatório)*
- **SC-001**: O atendimento cadastra uma pessoa e a indica numa autorização em menos de 3 minutos.
- **SC-002**: A recepção descobre se uma pessoa pode entrar, e por quê, em menos de 10 segundos a partir do nome ou CPF.
- **SC-003**: Em 100% dos casos, pessoas suspensas, encerradas, descredenciadas, revogadas ou recusadas aparecem como "Sem acesso" a partir da data de efeito.
- **SC-004**: 100% das pessoas com acesso liberado têm aprovação do Autorizador e aceite registrado, com versão e data.
- **SC-005**: 100% das decisões administrativas têm processo SEI, autoridade, data e fundamentação.
- **SC-006**: Nenhum menor de 18 anos com acesso liberado sem termo do responsável registrado.
- **SC-007**: A busca responde em menos de 1 segundo com até 5.000 pessoas.
- **SC-008**: Perfis sem permissão são impedidos em 100% das ações restritas, verificado por testes.

---

## Premissas
- O espaço é gratuito; não há preços nem cobrança (art. 2º).
- Há um único espaço.
- Nesta feature só a equipe acessa o sistema; o aceite eletrônico do usuário acontece no terminal interno, presencialmente. Usuários externos ganham acesso na 002 (inscrição) e na 008 (portal), com CPF e código por e-mail (README).
- O processo administrativo tramita no SEI; o sistema registra números e efeitos, sem integração automática.
- A suspensão conta dias corridos, porque o regimento não diz "úteis".
- A biometria facial é coletada só depois da aprovação, na recepção (feature 003).
- A base legal e os prazos de retenção serão confirmados com o DPO (README, pendências P03 e P04).

## Fora do escopo
- Colaboradores do terminal urbano: não previstos no Regimento; dependem de alteração dele (art. 25).
- Inscrições, classificação e aceite pelo gestor → feature 002.
- Biometria, QR Code, passagem na porta, frequência e alertas → feature 003.
- Áreas comuns, reserva noturna e eventos → feature 004.
- Visitantes → feature 005.
- Ocorrências e prazos do processo de penalidade → feature 006.
- Relatórios de evolução dos projetos → feature 007.
- Integração automática com o SEI.
- **Adiados (2026-11-28)**: importação de CSV (US7, FR-037, FR-038) e eliminação dos logs de auditoria pelo prazo de retenção (parte de FR-042).

## Esclarecimentos

### Sessão 2026-11-27 (1)
- P: Um único negócio ou vários operadores (SaaS)? → R: Um único coworking. (FR-001)
- P: Várias unidades? → R: Não. (FR-001)
- P: Aviso prévio, multa ou pausa de contratos? → R: Não se aplica. O espaço é público e gratuito, regido pelo Decreto nº 1846/2026; o vínculo é uma autorização de uso precária. (FR-021 a FR-032)

> Com essas respostas, o rascunho anterior ("Membros, empresas e planos") foi substituído por esta spec, com numeração reiniciada. Ele nunca foi aprovado.

### Sessão 2026-11-27 (2)
- P: Inscrições e seleção dentro ou fora do sistema? → R: Dentro do sistema, mas só valem depois de aceitas pelo gestor. (FR-004; feature 002)
- P: Quando o titular é PJ, quem a autorização cobre? → R: Só as pessoas que o titular indicar, e cada pessoa precisa ser aprovada pelo gestor. Empresa não é usuária, só seus integrantes. (FR-009, FR-017, FR-026)
- P: O aceite é feito no SEI ou no sistema? → R: Das duas formas. Via SEI, basta indicar o processo, e o gestor aprova. (FR-020)
- Diretriz: o Regimento é sempre a regra principal. O README do controle de acesso v2.0 é fonte complementar: dele vieram o horário padrão, os perfis internos, a autenticação, foto de rosto, termo para menores, log de auditoria e prazos de retenção. (FR-002, FR-008, FR-011, FR-033 a FR-036, FR-039 a FR-042)

### Sessão 2026-11-27 (3)
- Fonte complementar: protótipo "Coworking Maringá" (agendamento e presenças), abaixo do README na prevalência. Dele vieram o cadastro de espaços com capacidade, fechamentos por espaço com motivo e os perfis configuráveis por matriz de permissões. (FR-002, FR-003, FR-034) As regras de reserva, check-in, faltas e relatórios do protótipo vão para as features 003, 004 e 009. Login com senha e cadastro aberto ao público não foram adotados, porque o README e o Regimento definem outra coisa.

### Sessão 2026-11-27 (4)
- P: Colaboradores do terminal, representantes de instituição e alunos (README) entram no sistema? → R: Sim, mas vale o que o Regimento prevê. O que não estiver previsto nele fica para uma atualização futura do sistema.
  - **Alunos** e **representantes de instituição** entram agora, como participantes de ações, projetos ou cursos vinculados ao espaço e como agentes de inovação (art. 5º, I e III). (FR-004A, FR-008, FR-009, FR-016)
  - **Colaboradores do terminal** não estão previstos no Regimento: ficam fora desta versão e voltam à pauta se o Regimento for alterado (art. 25).

### Sessão 2026-11-27 (5) — emenda após aprovação
- Decisão do responsável pelo produto: login da equipe por **usuário e senha do próprio sistema, sem LDAP**. Substitui o login pelo domínio corporativo vindo do README. (FR-033, FR-035, US6 cenário 1) O restante da spec não muda.

### Sessão 2026-11-27 (6) — emenda após aprovação
- Decisão do responsável pelo produto: **sem verificação em duas etapas (2FA)** para a equipe interna; substitui a exigência do README para Administradores e Autorizadores. Login dos usuários externos (features 002/008) permanece CPF + código por e-mail, conforme o README. (FR-033, US6 cenário 1)

### Sessão 2026-11-28 (7) — emenda após a análise de consistência (`analyze.md`)
- **Renovação antecipada (A1)**: ao renovar antes do fim, a nova autorização começa no dia seguinte ao término da anterior, as pessoas passam à nova sem nova fila e a vaga e a unicidade de autorização vigente passam para a nova. (FR-019, FR-025, US4 cenário 7)
- **Nova versão do Regimento ou do Termo (A2)**: não bloqueia o acesso; a pessoa fica com o aviso "aceite a atualizar". (FR-020, FR-022)
- **Permissões (A3)**: a ficha completa tem permissão própria (Administrador, Autorizador e Atendimento) e o Administrador também cadastra pessoas e organizações. (FR-013, FR-034)
- **Contagem de vagas (M5)**: definida no FR-018.
- **Base legal (M7)**: seção "Finalidade e base legal", pendente do DPO.
- **Redefinição de senha por link (M4)**: incluída como cenário 7 da US6. (FR-033)
- **Motivos de "Sem acesso" (B1)**: lista do cenário 6 da US3 completada.
- **Adiados**: importação de CSV (US7, FR-037, FR-038) e eliminação dos logs de auditoria pelo prazo de retenção (parte de FR-042), a serem tratados no futuro.

## Checklist de qualidade da spec
- [x] Sem detalhes de implementação (linguagens, frameworks, APIs, tabelas)
- [x] Focada em valor para o usuário e no negócio
- [x] Requisitos testáveis e sem ambiguidade
- [x] Requisitos derivados de norma ou do README citam a fonte
- [x] Critérios de sucesso mensuráveis e agnósticos de tecnologia
- [x] Todas as stories com teste independente e cenários de aceite
- [x] Casos de borda identificados
- [x] Escopo delimitado; premissas e dependências explícitas
- [x] Finalidade e base legal declaradas (pendente de confirmação do DPO)
- [x] Nenhum `[NEEDS CLARIFICATION]` restante
