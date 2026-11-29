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
  criarPessoa,
  emitir,
  darAceite,
  fixarHoje,
  HOJE,
  indicar,
  soltarHoje,
} from '../suporte/us3.js';
import { situacaoDe } from '../suporte/us4.js';

describe('vigência: encerramento por data e autorizações a vencer (US4, FR-023)', () => {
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
    amb.app.get(CanalEmail).enviadas.length = 0;
  });

  it('US4-c1: encerra na virada do dia no fuso do espaço e a pessoa fica sem acesso', async () => {
    const eq = await criarEquipe(amb);
    const docs = await criarDocumentos(eq.ana);
    const edital = await criarEdital(eq.ana);
    const titular = await criarPessoa(amb, eq.carla, 1);
    const a = await emitir(eq.carla, { pessoaId: titular }, edital, { fim: '2026-03-31' });
    // O titular é pessoa física: ele mesmo é indicado, aprovado e dá o aceite.
    const i = await indicar(eq.carla, a.id, titular);
    await aprovar(eq.rafael, i.id).expect(200);
    await darAceite(amb, i.id, docs);
    const pessoaId = titular;

    expect((await situacaoDe(eq.bruno, pessoaId)).liberado).toBe(true);
    fixarHoje('2026-03-31');
    expect((await situacaoDe(eq.bruno, pessoaId)).liberado).toBe(true);
    fixarHoje('2026-04-01');
    const depois = await situacaoDe(eq.bruno, pessoaId);
    expect(depois.liberado).toBe(false);
    expect(depois.situacao).toBe('ENCERRADA');
  });

  it('US4-c2: lista as autorizações que terminam em 30 dias, da mais próxima à mais distante', async () => {
    const eq = await criarEquipe(amb);
    const edital = await criarEdital(eq.ana, { vagas: 10 });
    const ids: Record<string, string> = {};
    const casos: [string, string][] = [
      ['hoje', '2026-03-10'],
      ['em10', '2026-03-20'],
      ['em30', '2026-04-09'],
      ['em31', '2026-04-10'],
      ['em90', '2026-06-08'],
    ];
    let n = 1;
    for (const [nome, fim] of casos) {
      const titular = await criarPessoa(amb, eq.carla, n++);
      ids[nome] = (await emitir(eq.carla, { pessoaId: titular }, edital, { fim })).id;
    }
    // Já encerrada por desistência e já renovada ficam de fora.
    const t1 = await criarPessoa(amb, eq.carla, n++);
    const encerrada = await emitir(eq.carla, { pessoaId: t1 }, edital, { fim: '2026-03-25' });
    await amb.prisma.autorizacao.update({
      where: { id: encerrada.id },
      data: { encerradaEm: new Date('2026-03-12') },
    });
    const t2 = await criarPessoa(amb, eq.carla, n);
    const renovada = await emitir(eq.carla, { pessoaId: t2 }, edital, { fim: '2026-03-26' });
    await eq.rafael
      .post(`/api/v1/autorizacoes/${renovada.id}/renovacao`)
      .send({ novoFim: '2026-09-26' })
      .expect(201);

    const r = await eq.rafael.get('/api/v1/autorizacoes/a-vencer').expect(200);
    expect(r.body.map((x: { autorizacaoId: string }) => x.autorizacaoId)).toEqual([
      ids.hoje,
      ids.em10,
      ids.em30,
    ]);
    expect(r.body.map((x: { diasRestantes: number }) => x.diasRestantes)).toEqual([0, 10, 30]);
    expect(r.body[0]).toMatchObject({
      titular: { tipo: 'PESSOA', nome: 'Pessoa 1' },
      edital: '01/2026',
      vinculo: 'Residente 3x',
      fim: '2026-03-10',
      pessoasAprovadas: 0,
    });

    const maior = await eq.rafael.get('/api/v1/autorizacoes/a-vencer?dias=90').expect(200);
    expect(maior.body.map((x: { autorizacaoId: string }) => x.autorizacaoId)).toEqual([
      ids.hoje,
      ids.em10,
      ids.em30,
      ids.em31,
      ids.em90,
    ]);
    await eq.rafael.get('/api/v1/autorizacoes/a-vencer?dias=0').expect(400);
  });

  it('só quem aprova mudanças vê a lista (Atendimento e Recepção recebem 403)', async () => {
    const eq = await criarEquipe(amb);
    await eq.carla.get('/api/v1/autorizacoes/a-vencer').expect(403);
    await eq.bruno.get('/api/v1/autorizacoes/a-vencer').expect(403);
  });

  it('o aviso das 07:00 vai ao Autorizador só quando faltam 30, 15, 7 ou 1 dia', async () => {
    const eq = await criarEquipe(amb);
    const edital = await criarEdital(eq.ana, { vagas: 10 });
    let n = 1;
    const fins = [
      '2026-04-09',
      '2026-03-25',
      '2026-03-17',
      '2026-03-11',
      '2026-03-20',
      '2026-04-08',
    ];
    for (const fim of fins) {
      const t = await criarPessoa(amb, eq.carla, n++);
      await emitir(eq.carla, { pessoaId: t }, edital, { fim });
    }
    const r = await manutencao.avisarAVencer(HOJE);
    expect(r).toEqual({ destinatarios: 1, autorizacoes: 4 });
    const msgs = amb.app.get(CanalEmail).enviadas;
    expect(msgs).toHaveLength(1);
    expect(msgs[0]!.para).toBe('rafael@teste.local');
    expect(msgs[0]!.texto).toContain('Pessoa 1');
    expect(msgs[0]!.texto).toContain('termina em 2026-04-09 (30 dia(s))');
    // 03-20 (10 dias) e 04-08 (29 dias) não estão nos prazos de aviso.
    expect(msgs[0]!.texto).not.toContain('Pessoa 5');
    expect(msgs[0]!.texto).not.toContain('Pessoa 6');
  });

  it('sem nada a avisar, não envia e-mail', async () => {
    await criarEquipe(amb);
    expect(await manutencao.avisarAVencer(HOJE)).toEqual({ destinatarios: 0, autorizacoes: 0 });
    expect(amb.app.get(CanalEmail).enviadas).toHaveLength(0);
  });
});
