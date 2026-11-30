import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { iniciarAmbiente, type Ambiente } from '../suporte/ambiente.js';
import {
  aprovar,
  criarEdital,
  criarEquipe,
  criarPessoa,
  emitir,
  fixarHoje,
  indicar,
  soltarHoje,
} from '../suporte/us3.js';

describe('listagem de autorizações e opções de emissão (apoio às telas da US3)', () => {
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
    await amb.limpar();
  });

  it('lista as autorizações e, com `pendentes`, só as que têm indicação aguardando aprovação', async () => {
    const { ana, carla, rafael } = await criarEquipe(amb);
    const { editalId, modalidadeId } = await criarEdital(ana);
    const p1 = await criarPessoa(amb, carla, 1);
    const p2 = await criarPessoa(amb, carla, 2);
    const a1 = await emitir(carla, { pessoaId: p1 }, { editalId, modalidadeId });
    const a2 = await emitir(carla, { pessoaId: p2 }, { editalId, modalidadeId });
    const i1 = await indicar(carla, a1.id, p1);
    await indicar(carla, a2.id, p2);

    const todas = await rafael.get('/api/v1/autorizacoes').expect(200);
    expect(todas.body.total).toBe(2);
    expect(todas.body.itens[0]).toMatchObject({
      titularTipo: 'PESSOA',
      indicacoesTotal: 1,
      indicacoesPendentes: 1,
    });
    expect(todas.body.itens[0].vinculo).toMatchObject({ tipo: 'EDITAL' });
    expect(todas.body.itens[0].vinculo.rotulo).toContain('Residente 3x');

    await aprovar(rafael, i1.id).expect(200);
    const pendentes = await rafael.get('/api/v1/autorizacoes?pendentes=true').expect(200);
    expect(pendentes.body.total).toBe(1);
    expect(pendentes.body.itens[0].id).toBe(a2.id);
  });

  it('a lista exige login e a permissão de consulta', async () => {
    const { bruno } = await criarEquipe(amb);
    await bruno.get('/api/v1/autorizacoes').expect(200);
    await amb.http().get('/api/v1/autorizacoes').expect(401);
  });

  it('as opções de emissão trazem editais em vigor com modalidades, para quem emite', async () => {
    const { ana, carla, rafael } = await criarEquipe(amb);
    const { editalId, modalidadeId } = await criarEdital(ana);
    const r = await carla.get('/api/v1/autorizacoes/opcoes').expect(200);
    const edital = r.body.editais.find((e: { id: string }) => e.id === editalId);
    expect(edital.modalidades).toEqual([{ id: modalidadeId, nome: 'Residente 3x', vagas: 5 }]);
    expect(r.body.acoes).toEqual([]);
    // Quem só aprova não emite: sem a permissão, 403.
    await rafael.get('/api/v1/autorizacoes/opcoes').expect(403);
  });
});
