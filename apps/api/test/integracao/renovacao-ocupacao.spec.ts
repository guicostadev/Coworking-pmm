import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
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
  indicar,
  soltarHoje,
  vincular,
} from '../suporte/us3.js';
import { pessoaLiberada, situacaoDe } from '../suporte/us4.js';

describe('renovação antecipada: ocupação e vaga passam atomicamente (US4-c7, FR-018, FR-019, FR-025)', () => {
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

  /** Organização titular com duas pessoas liberadas, uma pessoa retirada e uma aguardando. */
  async function cenario() {
    const eq = await criarEquipe(amb);
    const docs = await criarDocumentos(eq.ana);
    const edital = await criarEdital(eq.ana, { vagas: 5 });
    const organizacaoId = await criarOrganizacao(eq.carla);
    const a = await emitir(eq.carla, { organizacaoId }, edital, { fim: '2026-03-31' });
    const p1 = await pessoaLiberada(amb, eq, docs, a.id, 1, organizacaoId);
    const p2 = await pessoaLiberada(amb, eq, docs, a.id, 2, organizacaoId);

    // Retirada em 05/03 (antes de hoje e do fim), já com a vaga e a ocupação liberadas: não passa à nova.
    const p3 = await pessoaLiberada(amb, eq, docs, a.id, 3, organizacaoId);
    await amb.prisma.indicacao.update({
      where: { id: p3.indicacaoId },
      data: { situacaoBase: 'RETIRADA', retiradaEm: new Date('2026-03-05'), ocupaVaga: false },
    });
    await amb.prisma.ocupacaoVigente.deleteMany({ where: { indicacaoId: p3.indicacaoId } });
    // Indicada e ainda sem decisão: fica na autorização anterior.
    const p4 = await criarPessoa(amb, eq.carla, 4);
    await vincular(eq.carla, organizacaoId, p4);
    const i4 = await indicar(eq.carla, a.id, p4);

    return {
      eq,
      docs,
      edital,
      organizacaoId,
      a,
      p1,
      p2,
      p3,
      p4: { pessoaId: p4, indicacaoId: i4.id },
    };
  }
  const renovar = (c: Awaited<ReturnType<typeof cenario>>, corpo = { novoFim: '2026-09-30' }) =>
    c.eq.rafael.post(`/api/v1/autorizacoes/${c.a.id}/renovacao`).send(corpo);

  it('cria a nova a partir do dia seguinte, copia só as elegíveis e transfere ocupação e vaga', async () => {
    const c = await cenario();
    const r = await renovar(c).expect(201);
    const nova = r.body.id as string;

    const indicacoes = await amb.prisma.indicacao.findMany({
      where: { autorizacaoId: nova },
      include: { aceites: true },
    });
    expect(indicacoes.map((i) => i.pessoaId).sort()).toEqual([c.p1.pessoaId, c.p2.pessoaId].sort());
    for (const i of indicacoes) {
      expect(i).toMatchObject({ situacaoBase: 'APROVADA', ocupaVaga: true });
      expect(i.renovadaDeId).toBeTruthy();
      expect(i.aceites.map((a) => a.situacao)).toEqual(['VALIDO']);
    }

    // Cada pessoa tem exatamente uma linha de ocupação, agora na indicação nova.
    const ocupacoes = await amb.prisma.ocupacaoVigente.findMany();
    expect(ocupacoes).toHaveLength(2);
    expect(ocupacoes.map((o) => o.indicacaoId).sort()).toEqual(indicacoes.map((i) => i.id).sort());

    // A vaga saiu das indicações antigas; a retirada e a pendente seguem como estavam.
    const antigas = await amb.prisma.indicacao.findMany({ where: { autorizacaoId: c.a.id } });
    const porPessoa = Object.fromEntries(antigas.map((i) => [i.pessoaId, i]));
    expect(porPessoa[c.p1.pessoaId]!.ocupaVaga).toBe(false);
    expect(porPessoa[c.p2.pessoaId]!.ocupaVaga).toBe(false);
    expect(porPessoa[c.p3.pessoaId]!.situacaoBase).toBe('RETIRADA');
    expect(porPessoa[c.p4.pessoaId]!.situacaoBase).toBe('AGUARDANDO_APROVACAO');
    expect(await amb.prisma.indicacao.count({ where: { autorizacaoId: nova } })).toBe(2);
  });

  it('o acesso segue pela anterior até o fim e pela nova depois, sem lacuna nem nova aprovação', async () => {
    const c = await cenario();
    const nova = (await renovar(c).expect(201)).body.id as string;
    const { pessoaId } = c.p1;

    const hoje = await situacaoDe(c.eq.bruno, pessoaId);
    expect(hoje).toMatchObject({ liberado: true, autorizacaoId: c.a.id });

    fixarHoje('2026-03-31');
    expect(await situacaoDe(c.eq.bruno, pessoaId)).toMatchObject({
      liberado: true,
      autorizacaoId: c.a.id,
    });

    fixarHoje('2026-04-01');
    const depois = await situacaoDe(c.eq.bruno, pessoaId);
    expect(depois).toMatchObject({ liberado: true, autorizacaoId: nova });
    expect(depois.vigencia).toEqual({ inicio: '2026-04-01', fim: '2026-09-30' });

    // A pessoa retirada não volta com a renovação.
    expect((await situacaoDe(c.eq.bruno, c.p3.pessoaId)).liberado).toBe(false);
  });

  it('a vaga da nova autorização conta uma vez só (sem contagem dupla)', async () => {
    const c = await cenario();
    await renovar(c).expect(201);
    // Modalidade com 5 vagas: as duas pessoas ocupam 2, sobram 3 (e não 1 por contagem dupla).
    const outraOrg = await criarOrganizacao(c.eq.carla, { cnpj: '11444777000161' });
    const outra = await emitir(c.eq.carla, { organizacaoId: outraOrg }, c.edital);
    const novos: string[] = [];
    for (const n of [5, 6, 7]) {
      const pessoaId = await criarPessoa(amb, c.eq.carla, n);
      await vincular(c.eq.carla, outraOrg, pessoaId);
      novos.push((await indicar(c.eq.carla, outra.id, pessoaId)).id);
    }
    for (const id of novos) await aprovar(c.eq.rafael, id).expect(200);
    const quarta = await criarPessoa(amb, c.eq.carla, 8);
    await vincular(c.eq.carla, outraOrg, quarta);
    const i = await indicar(c.eq.carla, outra.id, quarta);
    const r = await aprovar(c.eq.rafael, i.id).expect(409);
    expect(r.body.erro.codigo).toBe('SEM_VAGAS');
  });

  it('falha no meio reverte tudo: nada criado, ocupação e vagas como estavam', async () => {
    const c = await cenario();
    // Modalidade passa a comportar só uma pessoa, mas duas seriam transferidas.
    await amb.prisma.modalidade.update({
      where: { id: c.edital.modalidadeId },
      data: { vagas: 1 },
    });
    const antes = await amb.prisma.ocupacaoVigente.findMany({ orderBy: { pessoaId: 'asc' } });

    const r = await renovar(c).expect(409);
    expect(r.body.erro.codigo).toBe('SEM_VAGAS');

    expect(await amb.prisma.autorizacao.count({ where: { renovadaDeId: c.a.id } })).toBe(0);
    expect(await amb.prisma.indicacao.count({ where: { renovadaDeId: { not: null } } })).toBe(0);
    expect(await amb.prisma.ocupacaoVigente.findMany({ orderBy: { pessoaId: 'asc' } })).toEqual(
      antes,
    );
    const p1 = await amb.prisma.indicacao.findUniqueOrThrow({ where: { id: c.p1.indicacaoId } });
    expect(p1.ocupaVaga).toBe(true);
    expect((await situacaoDe(c.eq.bruno, c.p1.pessoaId)).liberado).toBe(true);
  });

  it('duas renovações simultâneas: só uma passa', async () => {
    const c = await cenario();
    const [a, b] = await Promise.all([renovar(c), renovar(c)]);
    expect([a.status, b.status].sort()).toEqual([201, 409]);
    const recusada = a.status === 409 ? a : b;
    expect(recusada.body.erro.codigo).toBe('AUTORIZACAO_JA_RENOVADA');
    expect(await amb.prisma.autorizacao.count({ where: { renovadaDeId: c.a.id } })).toBe(1);
    expect(await amb.prisma.ocupacaoVigente.count()).toBe(2);
  });
});
