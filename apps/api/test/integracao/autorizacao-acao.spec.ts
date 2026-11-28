import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { iniciarAmbiente, type Ambiente } from '../suporte/ambiente.js';
import { definirFuncionamento } from '../suporte/us1.js';
import {
  aprovar,
  criarDocumentos,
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

describe('autorização de ação de instituição (US3-c9, FR-016)', () => {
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

  async function cenario(acao: Record<string, unknown> = {}) {
    const equipe = await criarEquipe(amb);
    const docs = await criarDocumentos(equipe.ana);
    await definirFuncionamento(equipe.ana);
    const instituicao = await criarOrganizacao(equipe.carla, {
      tipo: 'INSTITUICAO',
      cnpj: '33444555000181',
      razaoSocial: 'Faculdade Exemplo',
    });
    const a = await equipe.ana
      .post('/api/v1/acoes')
      .send({
        nome: 'Curso de Programação',
        organizacaoId: instituicao,
        periodoInicio: '2026-03-01',
        periodoFim: '2026-06-30',
        horarios: [
          { diaSemana: 2, turno: 'Manhã' },
          { diaSemana: 4, turno: 'Manhã' },
        ],
        vagas: 2,
        ...acao,
      })
      .expect(201);
    return { ...equipe, docs, instituicao, acaoId: a.body.id as string };
  }

  it('a vigência é o período da ação e o acesso se limita aos dias e turnos dela', async () => {
    const c = await cenario();
    const aluno = await criarPessoa(amb, c.carla, 1, { perfil: 'ALUNO_ACAO' });
    await vincular(c.carla, c.instituicao, aluno);
    const auth = await emitir(c.carla, { organizacaoId: c.instituicao }, { acaoId: c.acaoId });
    expect(auth).toMatchObject({ inicio: '2026-03-10', fim: '2026-06-30' });
    const i = await indicar(c.carla, auth.id, aluno);
    await aprovar(c.rafael, i.id).expect(200);
    await darAceite(amb, i.id, c.docs);
    const s = (await c.bruno.get(`/api/v1/pessoas/${aluno}/situacao`).expect(200)).body;
    expect(s).toMatchObject({
      liberado: true,
      acao: { nome: 'Curso de Programação' },
      modalidade: null,
      horarios: [
        { diaSemana: 2, turno: 'Manhã' },
        { diaSemana: 4, turno: 'Manhã' },
      ],
      vigencia: { inicio: '2026-03-10', fim: '2026-06-30' },
    });
  });

  it('recusa vigência fora do período da ação', async () => {
    const c = await cenario();
    const r = await c.carla
      .post('/api/v1/autorizacoes')
      .send({
        titular: { organizacaoId: c.instituicao },
        vinculo: { acaoId: c.acaoId },
        fim: '2026-08-01',
      })
      .expect(422);
    expect(r.body.erro.codigo).toBe('VIGENCIA_INVALIDA');
  });

  it('ação já encerrada não aceita nova autorização', async () => {
    const c = await cenario({ periodoInicio: '2025-01-01', periodoFim: '2026-02-28' });
    const r = await c.carla
      .post('/api/v1/autorizacoes')
      .send({ titular: { organizacaoId: c.instituicao }, vinculo: { acaoId: c.acaoId } })
      .expect(422);
    expect(r.body.erro.codigo).toBe('ACAO_ENCERRADA');
  });

  it('as vagas da ação limitam as aprovações', async () => {
    const c = await cenario({ vagas: 1 });
    const auth = await emitir(c.carla, { organizacaoId: c.instituicao }, { acaoId: c.acaoId });
    const ids: string[] = [];
    for (const n of [1, 2]) {
      const p = await criarPessoa(amb, c.carla, n);
      await vincular(c.carla, c.instituicao, p);
      ids.push((await indicar(c.carla, auth.id, p)).id);
    }
    await aprovar(c.rafael, ids[0]!).expect(200);
    const r = await aprovar(c.rafael, ids[1]!).expect(409);
    expect(r.body.erro.codigo).toBe('SEM_VAGAS');
  });
});
