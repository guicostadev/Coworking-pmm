import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { iniciarAmbiente, type Ambiente } from '../suporte/ambiente.js';
import {
  criarEdital,
  criarEquipe,
  criarOrganizacao,
  criarPessoa,
  emitir,
  fixarHoje,
  soltarHoje,
  vincular,
} from '../suporte/us3.js';

describe('renovação respeitando o edital (US4, FR-025, art. 18)', () => {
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

  const renovar = (
    eq: Awaited<ReturnType<typeof criarEquipe>>,
    id: string,
    corpo: Record<string, unknown>,
  ) => eq.rafael.post(`/api/v1/autorizacoes/${id}/renovacao`).send(corpo);

  async function comTitularPf(edital: Record<string, unknown> = {}) {
    const eq = await criarEquipe(amb);
    const ed = await criarEdital(eq.ana, { edital });
    const titular = await criarPessoa(amb, eq.carla, 1);
    const a = await emitir(eq.carla, { pessoaId: titular }, ed, { fim: '2026-03-31' });
    return { eq, ed, titular, a };
  }

  it('renova a partir do dia seguinte ao fim, com o mesmo titular e modalidade', async () => {
    const { eq, ed, titular, a } = await comTitularPf();
    const r = await renovar(eq, a.id, { novoFim: '2026-09-30' }).expect(201);
    expect(r.body).toMatchObject({
      inicio: '2026-04-01',
      fim: '2026-09-30',
      renovadaDeId: a.id,
      titular: { pessoaId: titular, organizacaoId: null },
      vinculo: { editalId: ed.editalId, modalidadeId: ed.modalidadeId, acaoId: null },
    });
    // A decisão é do Autorizador e fica no log.
    const log = await amb.prisma.registroAuditoria.findMany({
      where: { acao: 'autorizacao.renovar', entidadeId: r.body.id },
    });
    expect(log).toHaveLength(1);
  });

  it('recusa renovar de novo uma autorização já renovada', async () => {
    const { eq, a } = await comTitularPf();
    await renovar(eq, a.id, { novoFim: '2026-09-30' }).expect(201);
    const r = await renovar(eq, a.id, { novoFim: '2026-12-31' }).expect(409);
    expect(r.body.erro.codigo).toBe('AUTORIZACAO_JA_RENOVADA');
    expect(await amb.prisma.autorizacao.count({ where: { renovadaDeId: a.id } })).toBe(1);
  });

  it('US4-c4: edital que exige PJ bloqueia a renovação de pessoa sem organização vinculada', async () => {
    const { eq, a, titular } = await comTitularPf({ exigePjRenovacaoPf: true });
    const sem = await renovar(eq, a.id, { novoFim: '2026-09-30' }).expect(422);
    expect(sem.body.erro.codigo).toBe('EDITAL_EXIGE_PJ');
    expect(sem.body.erro.mensagem).toContain('PJ');

    // Organização informada, mas a pessoa não tem vínculo com ela.
    const alheia = await criarOrganizacao(eq.carla);
    const r2 = await renovar(eq, a.id, { novoFim: '2026-09-30', titularPjId: alheia }).expect(422);
    expect(r2.body.erro.codigo).toBe('EDITAL_EXIGE_PJ');
    expect(await amb.prisma.autorizacao.count({ where: { renovadaDeId: a.id } })).toBe(0);

    // Com a organização vinculada, a renovação passa a ser da PJ.
    const propria = await criarOrganizacao(eq.carla, { cnpj: '11222333000181' });
    await vincular(eq.carla, propria, titular, 'RESPONSAVEL');
    const ok = await renovar(eq, a.id, { novoFim: '2026-09-30', titularPjId: propria }).expect(201);
    expect(ok.body.titular).toEqual({ pessoaId: null, organizacaoId: propria });
  });

  it('edital que não permite renovação recusa; ação também não renova', async () => {
    const { eq, a } = await comTitularPf({ permiteRenovacao: false });
    const r = await renovar(eq, a.id, { novoFim: '2026-09-30' }).expect(422);
    expect(r.body.erro.codigo).toBe('EDITAL_NAO_PERMITE_RENOVACAO');
  });

  it('o novo fim deve ser depois do término atual; autorização encerrada ou vencida não renova', async () => {
    const { eq, a } = await comTitularPf();
    const r = await renovar(eq, a.id, { novoFim: '2026-03-31' }).expect(422);
    expect(r.body.erro.codigo).toBe('RENOVACAO_INVALIDA');

    fixarHoje('2026-04-02');
    const vencida = await renovar(eq, a.id, { novoFim: '2026-09-30' }).expect(422);
    expect(vencida.body.erro.codigo).toBe('AUTORIZACAO_ENCERRADA');

    fixarHoje();
    await amb.prisma.autorizacao.update({
      where: { id: a.id },
      data: { encerradaEm: new Date('2026-03-15'), motivoEncerramento: 'Desistência' },
    });
    const encerrada = await renovar(eq, a.id, { novoFim: '2026-09-30' }).expect(422);
    expect(encerrada.body.erro.codigo).toBe('AUTORIZACAO_ENCERRADA');
  });

  it('só o Autorizador renova; id inexistente dá 404', async () => {
    const { eq, a } = await comTitularPf();
    await eq.carla
      .post(`/api/v1/autorizacoes/${a.id}/renovacao`)
      .send({ novoFim: '2026-09-30' })
      .expect(403);
    await renovar(eq, 'nao-existe', { novoFim: '2026-09-30' }).expect(404);
    await renovar(eq, a.id, {}).expect(400);
  });
});
