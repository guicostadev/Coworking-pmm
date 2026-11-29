import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { novoId } from '../../src/comum/ids.js';
import { iniciarAmbiente, type Ambiente } from '../suporte/ambiente.js';
import { criarEquipe } from '../suporte/us3.js';

/** US6 — consulta do log de auditoria com filtros e paginação (FR-039). */
describe('GET /auditoria (US6)', () => {
  let amb: Ambiente;
  beforeAll(async () => {
    amb = await iniciarAmbiente();
  });
  afterAll(async () => amb.fechar());
  beforeEach(async () => {
    await amb.limpar();
  });

  async function registrar(servidorId: string, acao: string, entidade: string, quando: string) {
    await amb.prisma.registroAuditoria.create({
      data: { id: novoId(), servidorId, acao, entidade, ocorridoEm: new Date(quando) },
    });
  }

  it('só quem tem ver_log_auditoria consulta', async () => {
    const { ana, carla } = await criarEquipe(amb);
    await carla.get('/api/v1/auditoria').expect(403);
    await ana.get('/api/v1/auditoria').expect(200);
  });

  it('lista do mais recente ao mais antigo, com nome do servidor, e pagina', async () => {
    const { ana } = await criarEquipe(amb);
    const id = (await amb.prisma.servidor.findUniqueOrThrow({ where: { username: 'carla' } })).id;
    await registrar(id, 'pessoa.criar', 'pessoa', '2026-03-01T10:00:00Z');
    await registrar(id, 'pessoa.editar', 'pessoa', '2026-03-02T10:00:00Z');
    await registrar(id, 'perfil.criar', 'perfil', '2026-03-03T10:00:00Z');

    const r = await ana.get('/api/v1/auditoria?tamanho=2').expect(200);
    expect(r.body.total).toBe(3);
    expect(r.body.pagina).toBe(1);
    expect(r.body.itens.map((i: { acao: string }) => i.acao)).toEqual([
      'perfil.criar',
      'pessoa.editar',
    ]);
    expect(r.body.itens[0].servidor).toEqual({ id, nome: 'Servidor carla' });

    const p2 = await ana.get('/api/v1/auditoria?tamanho=2&pagina=2').expect(200);
    expect(p2.body.itens.map((i: { acao: string }) => i.acao)).toEqual(['pessoa.criar']);
  });

  it('filtra por servidor, ação, entidade e período (data final inclusiva)', async () => {
    const { ana } = await criarEquipe(amb);
    const carla = (await amb.prisma.servidor.findUniqueOrThrow({ where: { username: 'carla' } }))
      .id;
    const rafael = (await amb.prisma.servidor.findUniqueOrThrow({ where: { username: 'rafael' } }))
      .id;
    await registrar(carla, 'pessoa.criar', 'pessoa', '2026-03-01T10:00:00Z');
    await registrar(carla, 'pessoa.editar', 'pessoa', '2026-03-02T23:30:00Z');
    await registrar(rafael, 'autorizacao.aprovar', 'autorizacao', '2026-03-03T10:00:00Z');

    const acoes = async (qs: string) =>
      (await ana.get(`/api/v1/auditoria?${qs}`).expect(200)).body.itens.map(
        (i: { acao: string }) => i.acao,
      );
    expect(await acoes(`servidorId=${rafael}`)).toEqual(['autorizacao.aprovar']);
    expect(await acoes('acao=pessoa.criar')).toEqual(['pessoa.criar']);
    expect(await acoes('entidade=pessoa')).toEqual(['pessoa.editar', 'pessoa.criar']);
    expect(await acoes('de=2026-03-02&ate=2026-03-02')).toEqual(['pessoa.editar']);
    expect(await acoes('de=2026-03-03')).toEqual(['autorizacao.aprovar']);
  });

  it('recusa parâmetros inválidos', async () => {
    const { ana } = await criarEquipe(amb);
    await ana.get('/api/v1/auditoria?de=ontem').expect(400);
    await ana.get('/api/v1/auditoria?tamanho=1000').expect(400);
  });
});
