import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { CanalEmail } from '../../src/comum/notificacoes/canal-email.js';
import { ManutencaoRepository } from '../../src/modulos/manutencao/manutencao.repository.js';
import { ManutencaoService } from '../../src/modulos/manutencao/manutencao.service.js';
import { iniciarAmbiente, type Ambiente } from '../suporte/ambiente.js';
import {
  aprovar,
  criarDocumentos,
  criarEdital,
  criarEquipe,
  criarOrganizacao,
  criarPessoa,
  emitir,
  fixarHoje,
  HOJE,
  indicar,
  soltarHoje,
  vincular,
} from '../suporte/us3.js';
import { pessoaLiberada, situacaoDe } from '../suporte/us4.js';

describe('substituição de pessoa e desistência do titular (US4, FR-026, FR-027)', () => {
  let amb: Ambiente;
  let manutencao: ManutencaoService;
  beforeAll(async () => {
    fixarHoje();
    amb = await iniciarAmbiente();
    manutencao = new ManutencaoService(
      new ManutencaoRepository(amb.prisma),
      amb.app.get(CanalEmail),
    );
  });
  afterAll(async () => {
    soltarHoje();
    await amb.fechar();
  });
  beforeEach(async () => {
    fixarHoje();
    await amb.limpar();
  });

  /** Edital com 1 vaga; organização titular com a pessoa 1 liberada e a pessoa 2 pronta para entrar. */
  async function cenario(vagas = 1) {
    const eq = await criarEquipe(amb);
    const docs = await criarDocumentos(eq.ana);
    const edital = await criarEdital(eq.ana, { vagas, vagasTotal: vagas });
    const organizacaoId = await criarOrganizacao(eq.carla);
    const a = await emitir(eq.carla, { organizacaoId }, edital, { fim: '2026-06-30' });
    const sai = await pessoaLiberada(amb, eq, docs, a.id, 1, organizacaoId);
    const entraId = await criarPessoa(amb, eq.carla, 2);
    await vincular(eq.carla, organizacaoId, entraId);
    return { eq, docs, edital, organizacaoId, a, sai, entraId };
  }
  const substituir = (
    c: Awaited<ReturnType<typeof cenario>>,
    corpo: Record<string, unknown>,
    indicacaoId = c.sai.indicacaoId,
  ) => c.eq.rafael.post(`/api/v1/indicacoes/${indicacaoId}/substituicao`).send(corpo);

  describe('substituição', () => {
    it('US4-c5: a que sai perde o acesso na data e a que entra fica aguardando aprovação', async () => {
      const c = await cenario();
      const r = await substituir(c, { dataSaida: '2026-03-15', pessoaEntraId: c.entraId }).expect(
        200,
      );
      expect(r.body.saiu).toMatchObject({ situacaoBase: 'RETIRADA', retiradaEm: '2026-03-15' });
      expect(r.body.entrou).toMatchObject({
        pessoaId: c.entraId,
        situacaoBase: 'AGUARDANDO_APROVACAO',
      });

      // Até a véspera da saída a pessoa segue com acesso; na data, perde.
      expect((await situacaoDe(c.eq.bruno, c.sai.pessoaId)).liberado).toBe(true);
      fixarHoje('2026-03-14');
      expect((await situacaoDe(c.eq.bruno, c.sai.pessoaId)).liberado).toBe(true);
      fixarHoje('2026-03-15');
      const dia = await situacaoDe(c.eq.bruno, c.sai.pessoaId);
      expect(dia.liberado).toBe(false);
      expect(dia.situacao).toBe('RETIRADA');
      const entra = await situacaoDe(c.eq.bruno, c.entraId);
      expect(entra).toMatchObject({ liberado: false, situacao: 'AGUARDANDO_APROVACAO' });
    });

    it('saída com data futura mantém a vaga ocupada até o dia; o worker libera depois', async () => {
      const c = await cenario();
      await substituir(c, { dataSaida: '2026-03-15', pessoaEntraId: c.entraId }).expect(200);
      const novaIndicacao = await amb.prisma.indicacao.findFirstOrThrow({
        where: { pessoaId: c.entraId },
      });
      const cheia = await aprovar(c.eq.rafael, novaIndicacao.id).expect(409);
      expect(cheia.body.erro.codigo).toBe('SEM_VAGAS');

      fixarHoje('2026-03-15');
      await manutencao.liberarOcupacoesVencidas('2026-03-15');
      await aprovar(c.eq.rafael, novaIndicacao.id).expect(200);
      expect((await situacaoDe(c.eq.bruno, c.entraId)).situacao).toBe('AGUARDANDO_ACEITE');
    });

    it('saída hoje libera a ocupação e a vaga na hora, e a entrada já pode ser aprovada', async () => {
      const c = await cenario();
      await substituir(c, { dataSaida: HOJE, pessoaEntraId: c.entraId }).expect(200);
      expect(await amb.prisma.ocupacaoVigente.count()).toBe(0);
      const nova = await amb.prisma.indicacao.findFirstOrThrow({ where: { pessoaId: c.entraId } });
      await aprovar(c.eq.rafael, nova.id).expect(200);
      expect((await situacaoDe(c.eq.bruno, c.sai.pessoaId)).liberado).toBe(false);
    });

    it('recusa a entrada inválida e não retira ninguém (tudo ou nada)', async () => {
      const c = await cenario();
      const estranha = await criarPessoa(amb, c.eq.carla, 3);
      const r = await substituir(c, { dataSaida: HOJE, pessoaEntraId: estranha }).expect(422);
      expect(r.body.erro.codigo).toBe('PESSOA_NAO_VINCULADA_AO_TITULAR');
      const igual = await substituir(c, { dataSaida: HOJE, pessoaEntraId: c.sai.pessoaId }).expect(
        422,
      );
      expect(igual.body.erro.codigo).toBe('INDICACAO_NAO_SUBSTITUIVEL');
      const i = await amb.prisma.indicacao.findUniqueOrThrow({ where: { id: c.sai.indicacaoId } });
      expect(i).toMatchObject({ situacaoBase: 'APROVADA', retiradaEm: null, ocupaVaga: true });
      expect(await amb.prisma.ocupacaoVigente.count()).toBe(1);
    });

    it('recusa data de saída fora de hoje até o fim; indicação já retirada ou recusada não substitui', async () => {
      const c = await cenario();
      for (const dataSaida of ['2026-03-09', '2026-07-01']) {
        const r = await substituir(c, { dataSaida, pessoaEntraId: c.entraId }).expect(422);
        expect(r.body.erro.codigo).toBe('INDICACAO_NAO_SUBSTITUIVEL');
      }
      await substituir(c, { dataSaida: HOJE, pessoaEntraId: c.entraId }).expect(200);
      const de_novo = await substituir(c, { dataSaida: HOJE, pessoaEntraId: c.entraId }).expect(
        422,
      );
      expect(de_novo.body.erro.codigo).toBe('INDICACAO_NAO_SUBSTITUIVEL');

      const recusada = await indicar(
        c.eq.carla,
        c.a.id,
        await criarPessoa(amb, c.eq.carla, 4).then(async (id) => {
          await vincular(c.eq.carla, c.organizacaoId, id);
          return id;
        }),
      );
      await c.eq.rafael
        .post(`/api/v1/indicacoes/${recusada.id}/decisao`)
        .send({ decisao: 'RECUSAR', motivo: 'Teste' })
        .expect(200);
      const r = await substituir(
        c,
        { dataSaida: HOJE, pessoaEntraId: c.entraId },
        recusada.id,
      ).expect(422);
      expect(r.body.erro.codigo).toBe('INDICACAO_NAO_SUBSTITUIVEL');
    });

    it('só o Autorizador substitui', async () => {
      const c = await cenario();
      await c.eq.carla
        .post(`/api/v1/indicacoes/${c.sai.indicacaoId}/substituicao`)
        .send({ dataSaida: HOJE, pessoaEntraId: c.entraId })
        .expect(403);
    });
  });

  describe('desistência', () => {
    const desistir = (c: Awaited<ReturnType<typeof cenario>>, corpo: Record<string, unknown>) =>
      c.eq.rafael.post(`/api/v1/autorizacoes/${c.a.id}/desistencia`).send(corpo);

    it('US4-c6: encerra na data e libera as vagas', async () => {
      const c = await cenario();
      const r = await desistir(c, { data: HOJE, motivo: 'Mudou de cidade' }).expect(200);
      expect(r.body.encerradaEm).toBe(HOJE);

      const s = await situacaoDe(c.eq.bruno, c.sai.pessoaId);
      expect(s).toMatchObject({ liberado: false, situacao: 'ENCERRADA' });
      expect(await amb.prisma.ocupacaoVigente.count()).toBe(0);
      const i = await amb.prisma.indicacao.findUniqueOrThrow({ where: { id: c.sai.indicacaoId } });
      expect(i.ocupaVaga).toBe(false);
      const a = await amb.prisma.autorizacao.findUniqueOrThrow({ where: { id: c.a.id } });
      expect(a.motivoEncerramento).toBe('Mudou de cidade');

      // A vaga voltou: outra autorização do edital aprova alguém.
      const outraOrg = await criarOrganizacao(c.eq.carla, { cnpj: '11444777000161' });
      const outra = await emitir(c.eq.carla, { organizacaoId: outraOrg }, c.edital);
      const p = await criarPessoa(amb, c.eq.carla, 5);
      await vincular(c.eq.carla, outraOrg, p);
      await aprovar(c.eq.rafael, (await indicar(c.eq.carla, outra.id, p)).id).expect(200);
    });

    it('com data futura o acesso segue até lá e o worker libera as vagas no dia', async () => {
      const c = await cenario();
      await desistir(c, { data: '2026-04-01', motivo: 'Fim do projeto' }).expect(200);
      expect((await situacaoDe(c.eq.bruno, c.sai.pessoaId)).liberado).toBe(true);
      expect(await amb.prisma.ocupacaoVigente.count()).toBe(1);

      fixarHoje('2026-04-01');
      expect((await situacaoDe(c.eq.bruno, c.sai.pessoaId)).liberado).toBe(false);
      expect(await manutencao.liberarOcupacoesVencidas('2026-04-01')).toEqual({
        ocupacoes: 1,
        indicacoes: 1,
      });
    });

    it('recusa data fora da vigência, nova desistência e autorização já encerrada', async () => {
      const c = await cenario();
      for (const data of ['2025-12-31', '2026-07-01']) {
        const r = await desistir(c, { data, motivo: 'x' }).expect(422);
        expect(r.body.erro.codigo).toBe('DESISTENCIA_INVALIDA');
      }
      await desistir(c, { data: HOJE, motivo: 'x' }).expect(200);
      const r = await desistir(c, { data: HOJE, motivo: 'y' }).expect(422);
      expect(r.body.erro.codigo).toBe('AUTORIZACAO_ENCERRADA');
      await desistir(c, { data: HOJE }).expect(400);
    });

    it('só o Autorizador registra a desistência, e ela é auditada', async () => {
      const c = await cenario();
      await c.eq.carla
        .post(`/api/v1/autorizacoes/${c.a.id}/desistencia`)
        .send({ data: HOJE, motivo: 'x' })
        .expect(403);
      await desistir(c, { data: HOJE, motivo: 'x' }).expect(200);
      const log = await amb.prisma.registroAuditoria.findMany({
        where: { acao: 'autorizacao.desistir', entidadeId: c.a.id },
      });
      expect(log).toHaveLength(1);
    });
  });
});
