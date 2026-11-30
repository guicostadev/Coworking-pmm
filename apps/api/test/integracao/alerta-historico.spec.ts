import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { iniciarAmbiente, type Ambiente } from '../suporte/ambiente.js';
import {
  criarEdital,
  criarOrganizacao,
  emitir,
  fixarHoje,
  HOJE,
  soltarHoje,
  vincular,
} from '../suporte/us3.js';
import type { Agente } from '../suporte/us3.js';
import { cenarioDecisoes, decidir, decisaoValida } from '../suporte/us5.js';

describe('alerta de histórico de descredenciamento ou revogação (US2-c5, FR-015)', () => {
  let amb: Ambiente;
  beforeAll(async () => {
    fixarHoje();
    amb = await iniciarAmbiente();
  });
  afterAll(async () => {
    soltarHoje();
    await amb.fechar();
  });
  beforeEach(async () => {
    fixarHoje();
    await amb.limpar();
  });

  const ficha = async (agente: Agente, id: string) =>
    (await agente.get(`/api/v1/pessoas/${id}`).expect(200)).body;

  it('pessoa sem histórico não tem alerta; advertência não conta', async () => {
    const c = await cenarioDecisoes(amb);
    expect((await ficha(c.eq.carla, c.pessoaId)).alertaHistorico).toBeNull();
    await decidir(c.eq.ana, decisaoValida({ alvo: { indicacaoId: c.indicacaoId } })).expect(201);
    expect((await ficha(c.eq.carla, c.pessoaId)).alertaHistorico).toBeNull();
  });

  it('pessoa descredenciada mostra o histórico ao abrir a ficha e aparece na busca', async () => {
    const c = await cenarioDecisoes(amb);
    await decidir(
      c.eq.ana,
      decisaoValida({
        tipo: 'DESCREDENCIAMENTO',
        alvo: { indicacaoId: c.indicacaoId },
        efeitoInicio: HOJE,
      }),
    ).expect(201);
    const f = await ficha(c.eq.carla, c.pessoaId);
    expect(f.alertaHistorico).toEqual([
      expect.objectContaining({
        tipo: 'DESCREDENCIAMENTO',
        dataDecisao: HOJE,
        processoSei: '00000.000123/2026-11',
        recursoProvido: false,
      }),
    ]);
    const busca = await c.eq.bruno.get('/api/v1/pessoas?q=Pessoa 1').expect(200);
    expect(busca.body.itens[0].alertaHistorico).toHaveLength(1);
  });

  it('pessoa de autorização revogada também tem alerta', async () => {
    const c = await cenarioDecisoes(amb);
    await decidir(
      c.eq.ana,
      decisaoValida({
        tipo: 'REVOGACAO',
        alvo: { autorizacaoId: c.a.id },
        efeitoInicio: HOJE,
      }),
    ).expect(201);
    const f = await ficha(c.eq.carla, c.pessoaId);
    expect(f.alertaHistorico).toEqual([expect.objectContaining({ tipo: 'REVOGACAO' })]);
  });

  it('descredenciamento revertido em recurso continua no histórico, marcado como provido', async () => {
    const c = await cenarioDecisoes(amb);
    const d = (
      await decidir(
        c.eq.ana,
        decisaoValida({
          tipo: 'DESCREDENCIAMENTO',
          alvo: { indicacaoId: c.indicacaoId },
          efeitoInicio: HOJE,
        }),
      ).expect(201)
    ).body;
    await c.eq.ana
      .post(`/api/v1/decisoes/${d.id}/recurso`)
      .send({ processoSei: '00000.000456/2026-22', protocoladoEm: HOJE })
      .expect(201);
    await c.eq.ana
      .post(`/api/v1/decisoes/${d.id}/recurso/resultado`)
      .send({ resultado: 'PROVIDO', dataDecisao: HOJE, fundamentacao: 'Provido.' })
      .expect(200);
    const f = await ficha(c.eq.carla, c.pessoaId);
    expect(f.alertaHistorico[0]).toMatchObject({ tipo: 'DESCREDENCIAMENTO', recursoProvido: true });
  });

  it('indicar a pessoa em nova autorização mostra o alerta, sem bloquear', async () => {
    const c = await cenarioDecisoes(amb);
    await decidir(
      c.eq.ana,
      decisaoValida({
        tipo: 'DESCREDENCIAMENTO',
        alvo: { indicacaoId: c.indicacaoId },
        efeitoInicio: HOJE,
      }),
    ).expect(201);
    const edital = await criarEdital(c.eq.ana, { numero: '02', vagas: 3, vagasTotal: 3 });
    const outraOrg = await criarOrganizacao(c.eq.carla, {
      cnpj: '11444777000161',
      razaoSocial: 'Outra Tecnologia Ltda',
      email: 'outra@exemplo.com.br',
    });
    await vincular(c.eq.carla, outraOrg, c.pessoaId);
    const nova = await emitir(c.eq.carla, { organizacaoId: outraOrg }, edital, {
      fim: '2026-09-30',
    });
    const r = await c.eq.carla
      .post(`/api/v1/autorizacoes/${nova.id}/indicacoes`)
      .send({ pessoaId: c.pessoaId })
      .expect(201);
    expect(r.body.alertaHistorico).toEqual([
      expect.objectContaining({ tipo: 'DESCREDENCIAMENTO' }),
    ]);
  });

  it('a ficha da organização titular mostra o alerta de revogação e de descredenciamento, sem bloquear', async () => {
    const c = await cenarioDecisoes(amb);
    const org = async () =>
      (await c.eq.carla.get(`/api/v1/organizacoes/${c.organizacaoId}`).expect(200)).body;
    expect((await org()).alertaHistorico).toBeNull();

    await decidir(
      c.eq.ana,
      decisaoValida({
        tipo: 'DESCREDENCIAMENTO',
        alvo: { indicacaoId: c.indicacaoId },
        efeitoInicio: HOJE,
      }),
    ).expect(201);
    expect((await org()).alertaHistorico).toEqual([
      expect.objectContaining({ tipo: 'DESCREDENCIAMENTO' }),
    ]);

    await decidir(
      c.eq.ana,
      decisaoValida({ tipo: 'REVOGACAO', alvo: { autorizacaoId: c.a.id }, efeitoInicio: HOJE }),
    ).expect(201);
    const tipos = (await org()).alertaHistorico.map((h: { tipo: string }) => h.tipo);
    expect(tipos).toEqual(expect.arrayContaining(['DESCREDENCIAMENTO', 'REVOGACAO']));

    // A ficha completa (auditada) traz o mesmo alerta.
    const completa = await c.eq.ana
      .get(`/api/v1/organizacoes/${c.organizacaoId}?ficha=completa`)
      .expect(200);
    expect(completa.body.alertaHistorico).toHaveLength(2);
  });
});
