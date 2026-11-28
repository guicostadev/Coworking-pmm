import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { iniciarAmbiente, type Ambiente } from '../suporte/ambiente.js';
import {
  aprovar,
  criarEdital,
  criarEquipe,
  criarOrganizacao,
  criarPessoa,
  emitir,
  fixarHoje,
  indicar,
  soltarHoje,
  vincular,
} from '../suporte/us3.js';

describe('desligamento de vínculo retira a indicação (US3, FR-009, FR-017)', () => {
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

  async function cenario() {
    const equipe = await criarEquipe(amb);
    const edital = await criarEdital(equipe.ana, { vagas: 2 });
    const organizacaoId = await criarOrganizacao(equipe.carla);
    const autorizacao = await emitir(equipe.carla, { organizacaoId }, edital);
    const pessoas: string[] = [];
    const vinculos: string[] = [];
    const indicacoes: string[] = [];
    for (const n of [1, 2]) {
      const p = await criarPessoa(amb, equipe.carla, n);
      pessoas.push(p);
      vinculos.push(
        await vincular(equipe.carla, organizacaoId, p, n === 1 ? 'RESPONSAVEL' : 'INTEGRANTE'),
      );
      const i = await indicar(equipe.carla, autorizacao.id, p);
      await aprovar(equipe.rafael, i.id).expect(200);
      indicacoes.push(i.id);
    }
    return { ...equipe, edital, organizacaoId, autorizacao, pessoas, vinculos, indicacoes };
  }

  it('desligar a pessoa retira a indicação, libera a vaga e tira o acesso na data (FR-009)', async () => {
    const c = await cenario();
    await c.carla
      .post(`/api/v1/organizacoes/${c.organizacaoId}/vinculos/${c.vinculos[1]}/desligamento`)
      .send({ data: '2026-03-10' })
      .expect(200);
    const i = await amb.prisma.indicacao.findUniqueOrThrow({ where: { id: c.indicacoes[1]! } });
    expect(i).toMatchObject({ situacaoBase: 'RETIRADA', ocupaVaga: false });
    expect(i.retiradaEm?.toISOString().slice(0, 10)).toBe('2026-03-10');
    expect(await amb.prisma.ocupacaoVigente.count({ where: { pessoaId: c.pessoas[1]! } })).toBe(0);
    // A outra pessoa segue aprovada.
    const outra = await amb.prisma.indicacao.findUniqueOrThrow({ where: { id: c.indicacoes[0]! } });
    expect(outra).toMatchObject({ situacaoBase: 'APROVADA', ocupaVaga: true });
    expect(await amb.prisma.registroAuditoria.count({ where: { acao: 'indicacao.retirar' } })).toBe(
      1,
    );
  });

  it('a vaga liberada pode ser ocupada por outra pessoa', async () => {
    const c = await cenario();
    await c.carla
      .post(`/api/v1/organizacoes/${c.organizacaoId}/vinculos/${c.vinculos[1]}/desligamento`)
      .send({})
      .expect(200);
    const nova = await criarPessoa(amb, c.carla, 3);
    await vincular(c.carla, c.organizacaoId, nova);
    const i = await indicar(c.carla, c.autorizacao.id, nova);
    await aprovar(c.rafael, i.id).expect(200);
  });

  it('desligar quem já teve a indicação recusada não mexe em nada', async () => {
    const c = await cenario();
    const p3 = await criarPessoa(amb, c.carla, 3);
    const v3 = await vincular(c.carla, c.organizacaoId, p3);
    const i3 = await indicar(c.carla, c.autorizacao.id, p3);
    await c.rafael
      .post(`/api/v1/indicacoes/${i3.id}/decisao`)
      .send({ decisao: 'RECUSAR', motivo: 'x' })
      .expect(200);
    await c.carla
      .post(`/api/v1/organizacoes/${c.organizacaoId}/vinculos/${v3}/desligamento`)
      .send({})
      .expect(200);
    const i = await amb.prisma.indicacao.findUniqueOrThrow({ where: { id: i3.id } });
    expect(i.situacaoBase).toBe('RECUSADA');
  });

  it('organização sem nenhuma pessoa aprovada tem a autorização, mas ninguém com acesso', async () => {
    const c = await cenario();
    for (const v of c.vinculos) {
      await c.carla
        .post(`/api/v1/organizacoes/${c.organizacaoId}/vinculos/${v}/desligamento`)
        .send({})
        .expect(200);
    }
    const a = await c.carla.get(`/api/v1/autorizacoes/${c.autorizacao.id}`).expect(200);
    expect(
      a.body.indicacoes.every((i: { situacaoBase: string }) => i.situacaoBase === 'RETIRADA'),
    ).toBe(true);
    expect(await amb.prisma.ocupacaoVigente.count()).toBe(0);
    for (const p of c.pessoas) {
      const s = await c.bruno.get(`/api/v1/pessoas/${p}/situacao`).expect(200);
      expect(s.body).toMatchObject({ liberado: false, situacao: 'RETIRADA' });
    }
  });

  it('desligamento com data futura mantém a vaga até o dia, mas a retirada já fica registrada', async () => {
    const c = await cenario();
    await c.carla
      .post(`/api/v1/organizacoes/${c.organizacaoId}/vinculos/${c.vinculos[1]}/desligamento`)
      .send({ data: '2026-03-20' })
      .expect(200);
    const i = await amb.prisma.indicacao.findUniqueOrThrow({ where: { id: c.indicacoes[1]! } });
    expect(i).toMatchObject({ situacaoBase: 'RETIRADA', ocupaVaga: true });
    const hoje = await c.bruno.get(`/api/v1/pessoas/${c.pessoas[1]}/situacao`).expect(200);
    expect(hoje.body.situacao).not.toBe('RETIRADA');
  });
});
