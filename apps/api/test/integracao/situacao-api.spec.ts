import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { iniciarAmbiente, type Ambiente } from '../suporte/ambiente.js';
import { cpfDeTeste, PNG_DE_TESTE } from '../suporte/us1.js';
import { cadastrarPessoa, pessoaValida } from '../suporte/us2.js';
import {
  aprovar,
  criarDocumentos,
  criarEdital,
  criarEquipe,
  criarOrganizacao,
  criarPessoa,
  darAceite,
  emitir,
  fixarHoje,
  indicar,
  soltarHoje,
  vincular,
} from '../suporte/us3.js';

describe('situação de acesso (US3, FR-021, FR-022)', () => {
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

  async function base() {
    const equipe = await criarEquipe(amb);
    const docs = await criarDocumentos(equipe.ana);
    const edital = await criarEdital(equipe.ana);
    const organizacaoId = await criarOrganizacao(equipe.carla);
    const pessoa = await criarPessoa(amb, equipe.carla, 1);
    await vincular(equipe.carla, organizacaoId, pessoa, 'RESPONSAVEL');
    return { ...equipe, docs, edital, organizacaoId, pessoa };
  }

  const situacao = async (
    agente: Awaited<ReturnType<typeof criarEquipe>>['bruno'],
    pessoa: string,
  ) => (await agente.get(`/api/v1/pessoas/${pessoa}/situacao`).expect(200)).body;

  it('pessoa sem autorização: Sem acesso, "Sem autorização" (US2-c1)', async () => {
    const c = await base();
    expect(await situacao(c.bruno, c.pessoa)).toMatchObject({
      liberado: false,
      rotulo: 'Sem acesso',
      situacao: 'SEM_AUTORIZACAO',
      motivo: 'Sem autorização',
      aceiteAtualizar: false,
      foto: null,
    });
  });

  it('percorre aguardando aprovação → aguardando aceite → acesso liberado (US3-c5)', async () => {
    const c = await base();
    const a = await emitir(c.carla, { organizacaoId: c.organizacaoId }, c.edital);
    const i = await indicar(c.carla, a.id, c.pessoa);
    expect((await situacao(c.bruno, c.pessoa)).situacao).toBe('AGUARDANDO_APROVACAO');
    await aprovar(c.rafael, i.id).expect(200);
    expect((await situacao(c.bruno, c.pessoa)).situacao).toBe('AGUARDANDO_ACEITE');
    await darAceite(amb, i.id, c.docs);
    const s = await situacao(c.bruno, c.pessoa);
    expect(s).toMatchObject({
      liberado: true,
      rotulo: 'Acesso liberado',
      situacao: 'ATIVA',
      aceiteAtualizar: false,
      modalidade: { nome: 'Residente 3x' },
      turnos: ['Manhã', 'Tarde'],
      vigencia: { inicio: '2026-03-10', fim: '2026-09-09' },
    });
  });

  it('indicação recusada: Sem acesso', async () => {
    const c = await base();
    const a = await emitir(c.carla, { organizacaoId: c.organizacaoId }, c.edital);
    const i = await indicar(c.carla, a.id, c.pessoa);
    await c.rafael
      .post(`/api/v1/indicacoes/${i.id}/decisao`)
      .send({ decisao: 'RECUSAR', motivo: 'Fora do perfil' })
      .expect(200);
    expect(await situacao(c.bruno, c.pessoa)).toMatchObject({
      liberado: false,
      situacao: 'RECUSADA',
    });
  });

  it('autorização que ainda não começou: Aguardando início, com a data', async () => {
    const c = await base();
    const a = await emitir(c.carla, { organizacaoId: c.organizacaoId }, c.edital, {
      inicio: '2026-04-01',
    });
    const i = await indicar(c.carla, a.id, c.pessoa);
    await aprovar(c.rafael, i.id).expect(200);
    await darAceite(amb, i.id, c.docs);
    expect(await situacao(c.bruno, c.pessoa)).toMatchObject({
      liberado: false,
      situacao: 'AGUARDANDO_INICIO',
      mudaEm: '2026-04-01',
    });
  });

  it('aceite via SEI pendente: Aguardando aprovação do gestor (US3-c4)', async () => {
    const c = await base();
    const a = await emitir(c.carla, { organizacaoId: c.organizacaoId }, c.edital);
    const i = await indicar(c.carla, a.id, c.pessoa);
    await aprovar(c.rafael, i.id).expect(200);
    await amb.prisma.aceite.create({
      data: {
        id: (await import('../../src/comum/ids.js')).novoId(),
        indicacaoId: i.id,
        regimentoId: c.docs.regimentoId,
        termoId: c.docs.termoId,
        forma: 'SEI',
        processoSei: '2026.0001/000001-0',
        situacao: 'AGUARDANDO_APROVACAO_GESTOR',
      },
    });
    expect(await situacao(c.bruno, c.pessoa)).toMatchObject({
      liberado: false,
      situacao: 'AGUARDANDO_APROVACAO_GESTOR',
    });
  });

  it('nova versão do Regimento mantém o acesso e acende "aceite a atualizar" (US3-c6, FR-020)', async () => {
    const c = await base();
    const a = await emitir(c.carla, { organizacaoId: c.organizacaoId }, c.edital);
    const i = await indicar(c.carla, a.id, c.pessoa);
    await aprovar(c.rafael, i.id).expect(200);
    await darAceite(amb, i.id, c.docs);
    const nova = await c.ana
      .post('/api/v1/documentos-normativos')
      .send({
        tipo: 'REGIMENTO',
        identificacao: 'Decreto novo',
        versao: '2',
        vigenteDesde: '2026-03-01',
        texto: 'v2',
      })
      .expect(201);
    const s = await situacao(c.bruno, c.pessoa);
    expect(s).toMatchObject({ liberado: true, aceiteAtualizar: true });
    // Novo aceite das versões vigentes limpa o aviso.
    await darAceite(amb, i.id, { regimentoId: nova.body.id, termoId: c.docs.termoId });
    expect((await situacao(c.bruno, c.pessoa)).aceiteAtualizar).toBe(false);
  });

  it('menor sem termo do responsável aparece como Sem acesso mesmo com autorização (US2-c3)', async () => {
    const c = await base();
    const m = await cadastrarPessoa(c.carla, pessoaValida(5, { nascimento: '2010-05-10' })).expect(
      201,
    );
    expect(await situacao(c.bruno, m.body.id)).toMatchObject({
      liberado: false,
      situacao: 'SEM_AUTORIZACAO',
    });
    await amb.prisma.pessoa.update({
      where: { id: m.body.id },
      data: { situacaoCadastro: 'AGUARDANDO_TERMO_RESPONSAVEL' },
    });
  });

  it('consulta por CPF no corpo: devolve foto, nome e CPF mascarado, nunca o CPF completo (FR-014)', async () => {
    const c = await base();
    const r = await cadastrarPessoa(c.carla, pessoaValida(3), PNG_DE_TESTE).expect(201);
    await amb.prisma.pessoa.update({
      where: { id: r.body.id },
      data: { situacaoCadastro: 'COMPLETO' },
    });
    const s = await c.bruno
      .post('/api/v1/situacao/por-cpf')
      .send({ cpf: cpfDeTeste(3) })
      .expect(200);
    expect(s.body.pessoa).toMatchObject({ id: r.body.id, nome: 'Marina Souza Lima' });
    expect(s.body.foto).toBe(`/api/v1/pessoas/${r.body.id}/foto`);
    expect(JSON.stringify(s.body)).not.toContain(cpfDeTeste(3));
    const sem = await c.bruno
      .post('/api/v1/situacao/por-cpf')
      .send({ cpf: cpfDeTeste(4) })
      .expect(404);
    expect(sem.body.erro.codigo).toBe('NAO_ENCONTRADO');
    const ruim = await c.bruno
      .post('/api/v1/situacao/por-cpf')
      .send({ cpf: '11111111111' })
      .expect(422);
    expect(ruim.body.erro.codigo).toBe('CPF_INVALIDO');
  });

  it('a Recepção consulta, mas não emite nem aprova', async () => {
    const c = await base();
    await c.bruno.post('/api/v1/autorizacoes').send({}).expect(403);
    await c.bruno
      .post('/api/v1/indicacoes/qualquer/decisao')
      .send({ decisao: 'APROVAR' })
      .expect(403);
  });

  it('responde em menos de 300 ms (SC-002)', async () => {
    const c = await base();
    const a = await emitir(c.carla, { organizacaoId: c.organizacaoId }, c.edital);
    const i = await indicar(c.carla, a.id, c.pessoa);
    await aprovar(c.rafael, i.id).expect(200);
    await darAceite(amb, i.id, c.docs);
    await situacao(c.bruno, c.pessoa); // aquece
    const t0 = performance.now();
    await situacao(c.bruno, c.pessoa);
    expect(performance.now() - t0).toBeLessThan(300);
  });
});
