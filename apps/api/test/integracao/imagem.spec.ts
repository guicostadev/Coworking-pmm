import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { iniciarAmbiente, type Ambiente } from '../suporte/ambiente.js';
import { criarEquipe, criarPessoa, fixarHoje, soltarHoje, HOJE } from '../suporte/us3.js';

/** US8 — autorização de uso de imagem: separada, opcional, com data e revogável (FR-040). */
describe('autorização de imagem (US8-c1)', () => {
  let amb: Ambiente;
  beforeAll(async () => {
    amb = await iniciarAmbiente();
  });
  afterAll(async () => {
    soltarHoje();
    await amb.fechar();
  });
  beforeEach(async () => {
    await amb.limpar();
    fixarHoje();
  });

  const url = (id: string) => `/api/v1/pessoas/${id}/autorizacao-imagem`;
  const codigo = (r: { body: { erro: { codigo: string } } }) => r.body.erro.codigo;

  it('registra com data e mostra a autorização vigente', async () => {
    const { carla, bruno } = await criarEquipe(amb);
    const id = await criarPessoa(amb, carla, 1);
    const antes = await bruno.get(url(id)).expect(200);
    expect(antes.body).toEqual({ vigente: null, historico: [] });

    const r = await carla.post(url(id)).send({ data: '2026-03-09' }).expect(201);
    expect(r.body).toMatchObject({ autorizadaEm: '2026-03-09', revogadaEm: null });

    const depois = await bruno.get(url(id)).expect(200);
    expect(depois.body.vigente).toMatchObject({ autorizadaEm: '2026-03-09', revogadaEm: null });
    expect(depois.body.historico).toHaveLength(1);
  });

  it('revoga a qualquer momento, guarda o histórico e permite autorizar de novo', async () => {
    const { carla } = await criarEquipe(amb);
    const id = await criarPessoa(amb, carla, 1);
    await carla.post(url(id)).send({ data: '2026-03-01' }).expect(201);
    const revogada = await carla.delete(url(id)).expect(200);
    expect(revogada.body).toMatchObject({ autorizadaEm: '2026-03-01', revogadaEm: HOJE });

    await carla
      .delete(url(id))
      .expect(409)
      .expect((r) => expect(codigo(r)).toBe('IMAGEM_NAO_AUTORIZADA'));

    await carla.post(url(id)).send({ data: HOJE }).expect(201);
    const r = await carla.get(url(id)).expect(200);
    expect(r.body.vigente).toMatchObject({ autorizadaEm: HOJE });
    expect(r.body.historico).toHaveLength(2);
  });

  it('não aceita duas autorizações abertas, nem em pedidos simultâneos', async () => {
    const { carla } = await criarEquipe(amb);
    const id = await criarPessoa(amb, carla, 1);
    await carla.post(url(id)).send({ data: HOJE }).expect(201);
    await carla
      .post(url(id))
      .send({ data: HOJE })
      .expect(409)
      .expect((r) => expect(codigo(r)).toBe('IMAGEM_JA_AUTORIZADA'));

    const outra = await criarPessoa(amb, carla, 2);
    const [a, b] = await Promise.all([
      carla.post(url(outra)).send({ data: HOJE }),
      carla.post(url(outra)).send({ data: HOJE }),
    ]);
    expect([a.status, b.status].sort()).toEqual([201, 409]);
    expect(
      await amb.prisma.autorizacaoImagem.count({ where: { pessoaId: outra, vigente: true } }),
    ).toBe(1);
  });

  it('lista quem não autoriza imagem (nunca autorizou ou revogou)', async () => {
    const { carla, bruno } = await criarEquipe(amb);
    const autoriza = await criarPessoa(amb, carla, 1);
    const nunca = await criarPessoa(amb, carla, 2);
    const revogou = await criarPessoa(amb, carla, 3);
    await carla.post(url(autoriza)).send({ data: HOJE }).expect(201);
    await carla.post(url(revogou)).send({ data: HOJE }).expect(201);
    await carla.delete(url(revogou)).expect(200);

    const r = await bruno.get('/api/v1/lgpd/imagem/nao-autorizam').expect(200);
    expect(r.body.total).toBe(2);
    expect(r.body.itens.map((p: { id: string }) => p.id).sort()).toEqual([nunca, revogou].sort());
    expect(JSON.stringify(r.body)).not.toMatch(/\b\d{11}\b/); // sem CPF na lista (fronteira de palavra: ids aleatórios podem ter 11 dígitos seguidos)
  });

  it('só Atendimento registra e revoga; quem consulta apenas vê', async () => {
    const { ana, carla, bruno } = await criarEquipe(amb);
    const id = await criarPessoa(amb, carla, 1);
    await bruno.post(url(id)).send({ data: HOJE }).expect(403);
    await bruno.delete(url(id)).expect(403);
    await ana.post(url(id)).send({ data: HOJE }).expect(403); // Administrador não tem a permissão
    await bruno.get(url(id)).expect(200);
  });

  it('valida a data e a pessoa, e registra no log de auditoria', async () => {
    const { carla } = await criarEquipe(amb);
    const id = await criarPessoa(amb, carla, 1);
    await carla.post(url(id)).send({ data: 'ontem' }).expect(400);
    await carla.post(url(id)).send({}).expect(400);
    await carla.post(url('nao-existe')).send({ data: HOJE }).expect(404);
    await carla.post(url(id)).send({ data: HOJE }).expect(201);
    await carla.delete(url(id)).expect(200);
    const acoes = (await amb.prisma.registroAuditoria.findMany()).map((x) => x.acao);
    expect(acoes).toContain('imagem.autorizar');
    expect(acoes).toContain('imagem.revogar');
  });
});
