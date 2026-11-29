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

describe('vagas e ocupação vigente (US3, FR-018, FR-019)', () => {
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

  /** Organização com `n` integrantes indicados numa autorização do edital. */
  async function org(
    carla: Awaited<ReturnType<typeof criarEquipe>>['carla'],
    edital: { editalId: string; modalidadeId: string },
    n: number,
  ) {
    const organizacaoId = await criarOrganizacao(carla);
    const a = await emitir(carla, { organizacaoId }, edital);
    const indicacoes: string[] = [];
    const pessoas: string[] = [];
    for (let k = 1; k <= n; k++) {
      const p = await criarPessoa(amb, carla, k);
      await vincular(carla, organizacaoId, p);
      pessoas.push(p);
      indicacoes.push((await indicar(carla, a.id, p)).id);
    }
    return { organizacaoId, autorizacao: a, indicacoes, pessoas };
  }

  it('recusa a aprovação acima das vagas da modalidade (US3-c7)', async () => {
    const { ana, carla, rafael } = await criarEquipe(amb);
    const edital = await criarEdital(ana, { vagas: 1 });
    const { indicacoes } = await org(carla, edital, 2);
    await aprovar(rafael, indicacoes[0]!).expect(200);
    const r = await aprovar(rafael, indicacoes[1]!).expect(409);
    expect(r.body.erro.codigo).toBe('SEM_VAGAS');
    const ainda = await amb.prisma.indicacao.findUniqueOrThrow({ where: { id: indicacoes[1]! } });
    expect(ainda.situacaoBase).toBe('AGUARDANDO_APROVACAO');
  });

  it('recusa a aprovação acima do total de vagas do edital', async () => {
    const { ana, carla, rafael } = await criarEquipe(amb);
    const edital = await criarEdital(ana, { vagasTotal: 1, vagas: 1 });
    const { indicacoes } = await org(carla, edital, 2);
    await aprovar(rafael, indicacoes[0]!).expect(200);
    const r = await aprovar(rafael, indicacoes[1]!).expect(409);
    expect(r.body.erro.codigo).toBe('SEM_VAGAS');
  });

  it('duas aprovações simultâneas na última vaga: só uma passa (US3-c7)', async () => {
    const { ana, carla, rafael } = await criarEquipe(amb);
    const edital = await criarEdital(ana, { vagas: 1 });
    const { indicacoes } = await org(carla, edital, 2);
    const respostas = await Promise.all(indicacoes.map((id) => aprovar(rafael, id)));
    expect(respostas.map((r) => r.status).sort()).toEqual([200, 409]);
    const ocupando = await amb.prisma.indicacao.count({ where: { ocupaVaga: true } });
    expect(ocupando).toBe(1);
  });

  it('a mesma pessoa aprovada em duas autorizações ao mesmo tempo: só uma passa (US3-c8)', async () => {
    const { ana, carla, rafael } = await criarEquipe(amb);
    const e1 = await criarEdital(ana, { numero: '01' });
    const e2 = await criarEdital(ana, { numero: '02' });
    const organizacaoId = await criarOrganizacao(carla);
    const p = await criarPessoa(amb, carla, 1);
    await vincular(carla, organizacaoId, p);
    const a1 = await emitir(carla, { organizacaoId }, e1);
    const a2 = await emitir(carla, { organizacaoId }, e2);
    const i1 = await indicar(carla, a1.id, p);
    const i2 = await indicar(carla, a2.id, p);
    const respostas = await Promise.all([aprovar(rafael, i1.id), aprovar(rafael, i2.id)]);
    expect(respostas.map((r) => r.status).sort()).toEqual([200, 409]);
    const recusada = respostas.find((r) => r.status === 409)!;
    expect(recusada.body.erro.codigo).toBe('PESSOA_JA_EM_AUTORIZACAO_VIGENTE');
    expect(await amb.prisma.ocupacaoVigente.count({ where: { pessoaId: p } })).toBe(1);
  });

  it('o banco recusa uma segunda ocupação vigente da mesma pessoa (chave primária)', async () => {
    const { ana, carla, rafael } = await criarEquipe(amb);
    const edital = await criarEdital(ana);
    const { indicacoes, pessoas } = await org(carla, edital, 2);
    await aprovar(rafael, indicacoes[0]!).expect(200);
    await expect(
      amb.prisma.ocupacaoVigente.create({
        data: { pessoaId: pessoas[0]!, indicacaoId: indicacoes[1]!, desde: new Date('2026-03-10') },
      }),
    ).rejects.toMatchObject({ code: 'P2002' });
  });

  it('a vaga é liberada quando a autorização termina, mesmo antes do worker rodar (FR-018)', async () => {
    const { ana, carla, rafael } = await criarEquipe(amb);
    const edital = await criarEdital(ana, { vagas: 1 });
    const { indicacoes, autorizacao } = await org(carla, edital, 2);
    await aprovar(rafael, indicacoes[0]!).expect(200);
    // A autorização termina ontem; o worker ainda não limpou nada.
    await amb.prisma.autorizacao.update({
      where: { id: autorizacao.id },
      data: { fim: new Date('2026-03-09') },
    });
    // Segunda autorização no mesmo edital agora encontra a vaga livre.
    const outra = await org2(carla, edital);
    await aprovar(rafael, outra).expect(200);
  });

  it('a vaga é liberada na retirada da indicação, mesmo antes do worker rodar (FR-018)', async () => {
    const { ana, carla, rafael } = await criarEquipe(amb);
    const edital = await criarEdital(ana, { vagas: 1 });
    const { indicacoes } = await org(carla, edital, 2);
    await aprovar(rafael, indicacoes[0]!).expect(200);
    await aprovar(rafael, indicacoes[1]!).expect(409);
    // Retirada com data de hoje: ocupa_vaga continua true, mas a contagem já ignora a indicação.
    await amb.prisma.indicacao.update({
      where: { id: indicacoes[0]! },
      data: { retiradaEm: new Date('2026-03-10') },
    });
    await aprovar(rafael, indicacoes[1]!).expect(200);
  });

  it('retirada com data futura ainda ocupa a vaga até o dia (FR-018)', async () => {
    const { ana, carla, rafael } = await criarEquipe(amb);
    const edital = await criarEdital(ana, { vagas: 1 });
    const { indicacoes } = await org(carla, edital, 2);
    await aprovar(rafael, indicacoes[0]!).expect(200);
    await amb.prisma.indicacao.update({
      where: { id: indicacoes[0]! },
      data: { retiradaEm: new Date('2026-03-11') },
    });
    await aprovar(rafael, indicacoes[1]!).expect(409);
  });

  it('a contagem usa ocupa_vaga: indicação aprovada que já não ocupa vaga não conta', async () => {
    const { ana, carla, rafael } = await criarEquipe(amb);
    const edital = await criarEdital(ana, { vagas: 1 });
    const { indicacoes } = await org(carla, edital, 2);
    await aprovar(rafael, indicacoes[0]!).expect(200);
    await amb.prisma.indicacao.update({
      where: { id: indicacoes[0]! },
      data: { ocupaVaga: false },
    });
    await aprovar(rafael, indicacoes[1]!).expect(200);
  });

  /** Segunda organização, uma pessoa indicada; devolve o id da indicação. */
  async function org2(
    carla: Awaited<ReturnType<typeof criarEquipe>>['carla'],
    edital: { editalId: string; modalidadeId: string },
  ) {
    const organizacaoId = await criarOrganizacao(carla, {
      cnpj: '22333444000181',
      razaoSocial: 'Segunda Ltda',
    });
    const p = await criarPessoa(amb, carla, 20);
    await vincular(carla, organizacaoId, p);
    const a = await emitir(carla, { organizacaoId }, edital);
    return (await indicar(carla, a.id, p)).id;
  }

  it('pessoa com autorização vencida pode ser indicada e aprovada de novo (FR-019)', async () => {
    const { ana, carla, rafael } = await criarEquipe(amb);
    const e1 = await criarEdital(ana, { numero: '01' });
    const e2 = await criarEdital(ana, { numero: '02' });
    const organizacaoId = await criarOrganizacao(carla);
    const p = await criarPessoa(amb, carla, 1);
    await vincular(carla, organizacaoId, p);
    const a1 = await emitir(carla, { organizacaoId }, e1);
    await aprovar(rafael, (await indicar(carla, a1.id, p)).id).expect(200);
    await amb.prisma.autorizacao.update({
      where: { id: a1.id },
      data: { fim: new Date('2026-03-09') },
    });
    const a2 = await emitir(carla, { organizacaoId }, e2);
    const i2 = await indicar(carla, a2.id, p);
    await aprovar(rafael, i2.id).expect(200);
    const o = await amb.prisma.ocupacaoVigente.findUniqueOrThrow({ where: { pessoaId: p } });
    expect(o.indicacaoId).toBe(i2.id);
  });
});
