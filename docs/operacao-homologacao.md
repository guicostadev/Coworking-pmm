# Operação do ambiente de homologação (AMTECH)

Guia curto para subir, zerar e inspecionar o Coworking em homologação, na máquina local. Não serve para produção: as contas e a senha abaixo são de teste.

## Subir

```bash
docker compose up -d --build --wait
```

Sistema em `http://localhost:8080`; e-mails enviados em `http://localhost:8025` (Mailpit). A primeira subida compila web e API e leva alguns minutos.

## Contas de teste

Senha única `homologacao-2026!`: `ana` (Administradora), `rafael` (Autorizador), `carla` (Atendimento), `bruno` (Recepção). A carga é idempotente: subir de novo não duplica nada. As contas reais de produção são criadas pela Ana em **Equipe**; o seed recusa rodar em produção.

## Ver e-mails

Código de aceite, senha provisória e redefinição de senha não saem da máquina: abra o Mailpit.

## Zerar tudo

```bash
docker compose down -v
```

Apaga banco e arquivos (fotos). Sem o `-v`, `docker compose down` só para os serviços e mantém os dados.

## Simular a data

Só em homologação, para testar vigência, suspensão e vencimento:

```bash
APP_HOJE=2027-02-14 docker compose up -d --wait
```

Para voltar à data real, suba sem a variável.

## Conta com senha provisória

`SEED_CONTA_PROVISORIA=1 docker compose up -d --wait` cria a conta `provisoria`, que é obrigada a trocar a senha no primeiro acesso.

## Chaves de escopo

- `MVP` (padrão `1`): Auditoria, Dados pessoais e Retenção ficam escondidos. `MVP=0` libera as telas que ficaram para o desenvolvimento futuro.
- `RETENCAO_ATIVA` (padrão `0`): a rotina diária que anonimiza e apaga dados por prazo fica **desligada**. Só ligue (`1`) depois de o DPO validar base legal e prazos.

## Logs e saúde

```bash
docker compose ps                    # estado dos serviços
docker compose logs -f api           # logs da API (não trazem CPF, senha nem telefone)
curl http://localhost:8080/api/v1/saude
```

## PostgreSQL

O padrão é MySQL 8.4. Para conferir a portabilidade: `docker compose --profile postgres up -d` e ajuste `DATABASE_URL` para o PostgreSQL. O passo a passo da migração está em `db/portabilidade.md`.

## Problemas comuns

- **Porta 8080 ou 8025 ocupada**: pare o que usa a porta ou mude o mapeamento no `docker-compose.yml`.
- **Conta bloqueada**: 5 senhas erradas bloqueiam por 15 minutos; `docker compose down -v` zera.
- **Código novo não aparece**: use `--build`.
- **Serviço não fica saudável**: `docker compose logs migrar semear api web`.
