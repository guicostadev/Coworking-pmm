# Referência — Protótipo "Coworking Maringá" (agendamento e presenças)

> Protótipo navegável com dados fictícios, anexado pelo usuário em 2026-11-27: https://claude.ai/code/artifact/2181ef9c-2a98-4746-a44d-a6da5aa31818 . Este documento resume as regras e telas do protótipo para uso nas specs.
>
> **Prevalência**: Regimento (Decreto nº 1846/2026) > README do controle de acesso v2.0 > este protótipo. Os conflitos conhecidos estão no fim.

---

## Identidade visual
- Usa o **Design System PMM v1.4.0** (Prefeitura Municipal de Maringá): tokens da marca 2025, fonte Inter, componentes com prefixo `mn-`, tema claro e escuro, foco visível, "pular para o conteúdo", redução de movimento, contraste AA.

## Telas e perfis
| Tela | Quem usa (permissão no protótipo) |
|---|---|
| Entrar / criar cadastro (CPF ou e-mail + senha; aceite do termo) | Visitante |
| Reservar um espaço; Minhas reservas | Usuário (`reservar`) |
| Recepção: ocupação agora, chegada sem reserva, reservas do dia, check-in/out, correção | Recepção (`registrar_presenca`, `cadastrar_walkin`, `corrigir_presenca`) |
| Espaços | Administração (`gerir_espacos`) |
| Horários e fechamentos; Regras de uso | Administração (`gerir_regras`) |
| Perfis e permissões | Administração (`gerir_perfis`) |
| Relatórios; Log de auditoria | Gestão (`ver_relatorios`, `ver_log`) |

**Perfis configuráveis**: a administração cria perfis e marca as permissões de cada um numa matriz. Perfis de exemplo: Usuário, Recepção, Gestor, Administrador. O Administrador não pode perder `gerir_perfis`.

## Espaços
- 20 espaços de exemplo: 12 individuais (capacidade 1), 6 para 4 pessoas, 2 para 6 pessoas (60 vagas).
- Cada espaço tem nome, capacidade em pessoas e situação (ativo ou inativo).
- Desativar um espaço cancela as reservas futuras dele e avisa os usuários por e-mail.

## Horários e fechamentos
- Horário de abertura e fechamento por dia da semana (exemplo: seg–sex 8h–18h, sáb 8h–12h, dom fechado).
- Fechamento pontual por data, para todo o coworking ou um espaço, com motivo; cancela as reservas afetadas e avisa por e-mail.

## Reservas
- Cada reserva ocupa **uma vaga de um espaço por um bloco de 1 hora**.
- O usuário escolhe dia → horário (vê vagas livres) → espaço.
- Regras parametrizáveis (valores de exemplo):

| Regra | Valor |
|---|---|
| Tolerância para falta | 15 min após o início |
| Duração de quem chega sem reserva | 1 h |
| Máximo de horas por pessoa no dia | 4 |
| Máximo de reservas por pessoa na semana | 10 |
| Antecedência mínima para reservar | 60 min |
| Antecedência máxima | 7 dias |
| Prazo para cancelar | até 60 min antes |

- Situações da reserva: Reservada, Presente, Concluída, Falta, Cancelada.
- Sem check-in até o fim da tolerância: vira **Falta** automaticamente, a vaga é liberada e o fato fica no log.
- Alteração de regras vale para novas reservas e fica no log.

## Recepção
- Mapa de ocupação da hora atual por espaço (livre, parcial, lotado, indisponível).
- Check-in permitido de 15 min antes até o fim do bloco; check-out a qualquer momento.
- **Chegada sem reserva**: busca por CPF; se não houver cadastro, cadastra na hora com aceite do termo; reserva a duração configurada a partir de agora, já com check-in.
- **Correção de presença** com motivo obrigatório, registrada no log.
- Reconhecimento facial previsto para fase futura, com termo biométrico próprio.

## Relatórios (hoje / últimos 7 dias)
- Taxa de ocupação (vagas usadas ÷ vagas disponíveis).
- Horário de pico.
- Tempo médio de uso (entre check-in e check-out).
- Percentual de faltas.
- Gráfico de ocupação por horário. Exportação ainda não definida.

## Termo e e-mails
- Termo de uso e tratamento de dados (minuta v0.1), a definir com o encarregado de dados e a Procuradoria.
- E-mails previstos: recuperação de senha e avisos de cancelamento pela administração.

---

## Conflitos com fontes superiores e como resolver

| Protótipo | Fonte superior | Decisão |
|---|---|---|
| Qualquer pessoa cria cadastro e já reserva | Regimento, art. 5º, II, e arts. 3º e 26: só pessoas cadastradas **e autorizadas**, com aceite | Só reserva quem tem "Acesso liberado" (spec 001) |
| Reserva em qualquer horário aberto | Regimento, art. 8º, parágrafo único, e art. 15: uso conforme a modalidade autorizada | Reservas limitadas aos turnos da modalidade da pessoa |
| Chegada sem reserva cadastra pessoa nova na hora | Regimento, arts. 5º e 7º | Só para quem já tem acesso liberado; quem não tem é tratado como visitante (autorização prévia) |
| Login com senha | README: CPF + código por e-mail, sem senha; servidores pelo domínio corporativo | Vale o README |
| Horário 8h–18h | README: 8h–12h, 13h30–17h30 e 18h–22h (noturno com reserva); sáb 8h–12h e 13h30–17h | Vale o README como padrão; tudo configurável |
| Faltas só liberam a vaga | Regimento, art. 15, parágrafo único: descumprimento reiterado pode levar a revisão ou cancelamento | Faltas entram no acompanhamento de frequência e geram alerta; a decisão é da autoridade |
