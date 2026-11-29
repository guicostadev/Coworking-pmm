import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { iniciarAmbiente, type Ambiente } from '../suporte/ambiente.js';
import { cpfDeTeste } from '../suporte/us1.js';
import { criarEquipe, criarPessoa, fixarHoje, soltarHoje, HOJE } from '../suporte/us3.js';

/** US8 — exportação dos dados pessoais, sempre vinculada a uma requisição registrada (FR-041). */
describe('requisições e exportação de dados pessoais (US8-c2)', () => {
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

  const codigo = (r: { body: { erro: { codigo: string } } }) => r.body.erro.codigo;
  const requisicao = (pessoaId: string, extra: Record<string, unknown> = {}) => ({
    pessoaId,
    tipo: 'PORTABILIDADE',
    protocolo: 'SEI-2026-0001',
    solicitante: 'Pessoa 1',
    ...extra,
  });

  it('exporta em JSON legível por máquina, com os dados decifrados e a requisição', async () => {
    const { ana, carla } = await criarEquipe(amb);
    const id = await criarPessoa(amb, carla, 1);
    await carla.post(`/api/v1/pessoas/${id}/autorizacao-imagem`).send({ data: HOJE }).expect(201);
    const req = await ana.post('/api/v1/requisicoes-dados').send(requisicao(id)).expect(201);
    expect(req.body.requisicaoId).toBeTruthy();

    const r = await ana.get(`/api/v1/pessoas/${id}/exportacao?requisicao=${req.body.requisicaoId}`);
    expect(r.status).toBe(200);
    expect(r.headers['content-type']).toContain('application/json');
    expect(r.headers['content-disposition']).toContain('attachment');
    expect(r.body.requisicao).toMatchObject({
      protocolo: 'SEI-2026-0001',
      tipo: 'PORTABILIDADE',
      solicitante: 'Pessoa 1',
    });
    expect(r.body.pessoa).toMatchObject({
      id,
      nomeCompleto: 'Pessoa 1',
      cpf: cpfDeTeste(1),
      nascimento: '2000-05-10',
      telefone: '(44) 99999-0000',
      email: 'marina1@exemplo.gov.br',
      perfil: 'ESTUDANTE',
    });
    expect(r.body.autorizacaoImagem).toHaveLength(1);
    expect(r.body.autorizacoes).toEqual([]);
    expect(r.body.geradoEm).toBeTruthy();
  });

  it('grava no log quem exportou e por qual requisição, sem dados pessoais', async () => {
    const { ana, carla } = await criarEquipe(amb);
    const id = await criarPessoa(amb, carla, 1);
    const req = await ana.post('/api/v1/requisicoes-dados').send(requisicao(id)).expect(201);
    await ana
      .get(`/api/v1/pessoas/${id}/exportacao?requisicao=${req.body.requisicaoId}`)
      .expect(200);

    const registro = await amb.prisma.registroAuditoria.findFirstOrThrow({
      where: { acao: 'dados.exportar' },
    });
    expect(registro).toMatchObject({ entidade: 'pessoa', entidadeId: id });
    expect(registro.depois).toMatchObject({ requisicaoId: req.body.requisicaoId });
    expect(JSON.stringify(registro)).not.toContain(cpfDeTeste(1));
    expect(
      await amb.prisma.registroAuditoria.count({ where: { acao: 'requisicao_dados.registrar' } }),
    ).toBe(1);
    const gravada = await amb.prisma.requisicaoDados.findUniqueOrThrow({
      where: { id: req.body.requisicaoId },
    });
    expect(gravada.atendidaEm).not.toBeNull();
  });

  it('recusa exportar sem requisição ou com requisição que não é da pessoa', async () => {
    const { ana, carla } = await criarEquipe(amb);
    const a = await criarPessoa(amb, carla, 1);
    const b = await criarPessoa(amb, carla, 2);
    const req = await ana.post('/api/v1/requisicoes-dados').send(requisicao(a)).expect(201);

    await ana.get(`/api/v1/pessoas/${a}/exportacao`).expect(400);
    await ana
      .get(`/api/v1/pessoas/${b}/exportacao?requisicao=${req.body.requisicaoId}`)
      .expect(422)
      .expect((r) => expect(codigo(r)).toBe('REQUISICAO_INVALIDA'));
    await ana
      .get(`/api/v1/pessoas/${a}/exportacao?requisicao=nao-existe`)
      .expect(422)
      .expect((r) => expect(codigo(r)).toBe('REQUISICAO_INVALIDA'));
    expect(await amb.prisma.registroAuditoria.count({ where: { acao: 'dados.exportar' } })).toBe(0);
  });

  it('só quem tem exportar_dados_pessoais registra requisição e exporta', async () => {
    const { ana, carla } = await criarEquipe(amb);
    const id = await criarPessoa(amb, carla, 1);
    await carla.post('/api/v1/requisicoes-dados').send(requisicao(id)).expect(403);
    const req = await ana.post('/api/v1/requisicoes-dados').send(requisicao(id)).expect(201);
    await carla
      .get(`/api/v1/pessoas/${id}/exportacao?requisicao=${req.body.requisicaoId}`)
      .expect(403);
  });

  it('valida a requisição: protocolo único, pessoa existente, tipo conhecido', async () => {
    const { ana, carla } = await criarEquipe(amb);
    const id = await criarPessoa(amb, carla, 1);
    await ana.post('/api/v1/requisicoes-dados').send(requisicao(id)).expect(201);
    await ana
      .post('/api/v1/requisicoes-dados')
      .send(requisicao(id))
      .expect(409)
      .expect((r) => expect(codigo(r)).toBe('PROTOCOLO_DUPLICADO'));
    await ana
      .post('/api/v1/requisicoes-dados')
      .send(requisicao('nao-existe', { protocolo: 'SEI-2026-0002' }))
      .expect(404);
    await ana
      .post('/api/v1/requisicoes-dados')
      .send(requisicao(id, { protocolo: 'SEI-2026-0003', tipo: 'VENDA' }))
      .expect(400);
    await ana
      .post('/api/v1/requisicoes-dados')
      .send(requisicao(id, { protocolo: 'x' }))
      .expect(400);
  });

  it('lista as requisições de uma pessoa', async () => {
    const { ana, carla } = await criarEquipe(amb);
    const id = await criarPessoa(amb, carla, 1);
    await ana.post('/api/v1/requisicoes-dados').send(requisicao(id)).expect(201);
    await ana
      .post('/api/v1/requisicoes-dados')
      .send(requisicao(id, { protocolo: 'SEI-2026-0002', tipo: 'ACESSO' }))
      .expect(201);
    const r = await ana.get(`/api/v1/requisicoes-dados?pessoaId=${id}`).expect(200);
    expect(r.body.map((x: { protocolo: string }) => x.protocolo).sort()).toEqual([
      'SEI-2026-0001',
      'SEI-2026-0002',
    ]);
  });

  it('não exporta pessoa já anonimizada', async () => {
    const { ana, carla } = await criarEquipe(amb);
    const id = await criarPessoa(amb, carla, 1);
    const req = await ana.post('/api/v1/requisicoes-dados').send(requisicao(id)).expect(201);
    await amb.prisma.pessoa.update({
      where: { id },
      data: { situacaoCadastro: 'ANONIMIZADO', anonimizadoEm: new Date() },
    });
    await ana
      .get(`/api/v1/pessoas/${id}/exportacao?requisicao=${req.body.requisicaoId}`)
      .expect(409)
      .expect((r) => expect(codigo(r)).toBe('PESSOA_ANONIMIZADA'));
  });
});
