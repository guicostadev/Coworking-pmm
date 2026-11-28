import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { iniciarAmbiente, type Ambiente } from '../suporte/ambiente.js';
import { cadastrarPessoa, organizacaoValida, pessoaValida } from '../suporte/us2.js';

describe('organizações e vínculos (US2, FR-009)', () => {
  let amb: Ambiente;
  beforeAll(async () => {
    amb = await iniciarAmbiente();
  });
  afterAll(async () => amb.fechar());
  beforeEach(async () => {
    await amb.limpar();
    await amb.semearPerfis();
    await amb.criarServidor({ usuario: 'carla', perfis: ['Atendimento'] });
    await amb.criarServidor({ usuario: 'bruno', perfis: ['Recepção'] });
  });

  async function startupComResponsavel() {
    const carla = await amb.entrar('carla');
    const pessoa = await cadastrarPessoa(carla, pessoaValida(0)).expect(201);
    const org = await carla
      .post('/api/v1/organizacoes')
      .send(organizacaoValida({ razaoSocial: 'Zeta Orbital Ltda', nomeFantasia: 'Zeta' }))
      .expect(201);
    return { carla, pessoa: pessoa.body, org: org.body };
  }

  it('cadastra a startup com CNPJ, indica o responsável e a ficha o mostra (US2-c4)', async () => {
    const { carla, pessoa, org } = await startupComResponsavel();
    expect(org).toMatchObject({
      tipo: 'STARTUP',
      cnpj: '11222333000181',
      razaoSocial: 'Zeta Orbital Ltda',
    });
    const v = await carla
      .post(`/api/v1/organizacoes/${org.id}/vinculos`)
      .send({ pessoaId: pessoa.id, papel: 'RESPONSAVEL', data: '2026-02-01' })
      .expect(201);
    expect(v.body).toMatchObject({ papel: 'RESPONSAVEL', inicio: '2026-02-01', fim: null });
    const ficha = await carla.get(`/api/v1/organizacoes/${org.id}`).expect(200);
    expect(ficha.body.vinculos).toEqual([
      expect.objectContaining({
        pessoaId: pessoa.id,
        pessoaNome: 'Marina Souza Lima',
        papel: 'RESPONSAVEL',
        fim: null,
      }),
    ]);
    expect(ficha.body.responsavel).toMatchObject({ pessoaId: pessoa.id });
  });

  it('organização não é usuária: não tem situação de acesso nem aparece na busca de pessoas (US2-c4)', async () => {
    const { carla, org } = await startupComResponsavel();
    expect(org).not.toHaveProperty('situacaoAcesso');
    const pessoas = await carla.get('/api/v1/pessoas').query({ busca: 'Zeta Orbital' }).expect(200);
    expect(pessoas.body.itens).toHaveLength(0);
    const orgs = await carla.get('/api/v1/organizacoes').query({ busca: 'orbital' }).expect(200);
    expect(orgs.body.itens.map((o: { id: string }) => o.id)).toEqual([org.id]);
    const porCnpj = await carla
      .get('/api/v1/organizacoes')
      .query({ busca: '11.222.333/0001-81' })
      .expect(200);
    expect(porCnpj.body.itens).toHaveLength(1);
  });

  it('recusa CNPJ inválido e CNPJ já cadastrado', async () => {
    const carla = await amb.entrar('carla');
    const ruim = await carla
      .post('/api/v1/organizacoes')
      .send(organizacaoValida({ cnpj: '11.222.333/0001-80' }))
      .expect(422);
    expect(ruim.body.erro.codigo).toBe('CNPJ_INVALIDO');
    const primeira = await carla.post('/api/v1/organizacoes').send(organizacaoValida()).expect(201);
    const dup = await carla
      .post('/api/v1/organizacoes')
      .send(organizacaoValida({ cnpj: '11.222.333/0001-81', razaoSocial: 'Outra Ltda' }))
      .expect(409);
    expect(dup.body.erro).toMatchObject({
      codigo: 'CNPJ_JA_CADASTRADO',
      organizacaoId: primeira.body.id,
    });
  });

  it('corrige dados da organização sem mudar o CNPJ', async () => {
    const { carla, org } = await startupComResponsavel();
    const r = await carla
      .patch(`/api/v1/organizacoes/${org.id}`)
      .send({ nomeFantasia: 'Zeta Space', tipo: 'EMPRESA' })
      .expect(200);
    expect(r.body).toMatchObject({
      nomeFantasia: 'Zeta Space',
      tipo: 'EMPRESA',
      cnpj: '11222333000181',
    });
    const orgs = await carla.get('/api/v1/organizacoes').query({ busca: 'space' }).expect(200);
    expect(orgs.body.itens).toHaveLength(1);
  });

  it('não vincula a mesma pessoa duas vezes enquanto o vínculo está ativo', async () => {
    const { carla, pessoa, org } = await startupComResponsavel();
    await carla
      .post(`/api/v1/organizacoes/${org.id}/vinculos`)
      .send({ pessoaId: pessoa.id, papel: 'INTEGRANTE' })
      .expect(201);
    const r = await carla
      .post(`/api/v1/organizacoes/${org.id}/vinculos`)
      .send({ pessoaId: pessoa.id, papel: 'RESPONSAVEL' })
      .expect(409);
    expect(r.body.erro.codigo).toBe('JA_VINCULADA');
    await carla
      .post(`/api/v1/organizacoes/${org.id}/vinculos`)
      .send({ pessoaId: 'inexistente', papel: 'INTEGRANTE' })
      .expect(404);
  });

  it('desligar preenche a data de fim, e a pessoa pode ser vinculada de novo depois', async () => {
    const { carla, pessoa, org } = await startupComResponsavel();
    const v = await carla
      .post(`/api/v1/organizacoes/${org.id}/vinculos`)
      .send({ pessoaId: pessoa.id, papel: 'INTEGRANTE', data: '2026-02-01' })
      .expect(201);
    const d = await carla
      .post(`/api/v1/organizacoes/${org.id}/vinculos/${v.body.id}/desligamento`)
      .send({ data: '2026-05-31' })
      .expect(200);
    expect(d.body).toMatchObject({ id: v.body.id, fim: '2026-05-31' });
    const outra = await carla
      .post(`/api/v1/organizacoes/${org.id}/vinculos/${v.body.id}/desligamento`)
      .send({ data: '2026-06-30' })
      .expect(409);
    expect(outra.body.erro.codigo).toBe('VINCULO_ENCERRADO');
    await carla
      .post(`/api/v1/organizacoes/${org.id}/vinculos`)
      .send({ pessoaId: pessoa.id, papel: 'INTEGRANTE', data: '2026-08-01' })
      .expect(201);
    const ficha = await carla.get(`/api/v1/organizacoes/${org.id}`).expect(200);
    expect(ficha.body.vinculos).toHaveLength(2);
    const acoes = (await amb.prisma.registroAuditoria.findMany()).map((x) => x.acao);
    expect(acoes).toEqual(
      expect.arrayContaining(['organizacao.criar', 'vinculo.criar', 'vinculo.desligar']),
    );
  });

  it('a ficha da pessoa lista os vínculos', async () => {
    const { carla, pessoa, org } = await startupComResponsavel();
    await carla
      .post(`/api/v1/organizacoes/${org.id}/vinculos`)
      .send({ pessoaId: pessoa.id, papel: 'RESPONSAVEL' })
      .expect(201);
    const f = await carla
      .get(`/api/v1/pessoas/${pessoa.id}`)
      .query({ ficha: 'completa' })
      .expect(200);
    expect(f.body.vinculos).toEqual([
      expect.objectContaining({
        organizacaoId: org.id,
        razaoSocial: 'Zeta Orbital Ltda',
        papel: 'RESPONSAVEL',
      }),
    ]);
  });

  it('só quem tem `cadastrar_pessoas` cadastra; Recepção consulta o resumo', async () => {
    const { carla, org } = await startupComResponsavel();
    const bruno = await amb.entrar('bruno');
    await bruno
      .post('/api/v1/organizacoes')
      .send(organizacaoValida({ cnpj: '19131243000197' }))
      .expect(403);
    await bruno
      .post(`/api/v1/organizacoes/${org.id}/vinculos`)
      .send({ pessoaId: 'x', papel: 'INTEGRANTE' })
      .expect(403);
    const r = await bruno.get(`/api/v1/organizacoes/${org.id}`).expect(200);
    expect(r.body.razaoSocial).toBe('Zeta Orbital Ltda');
    void carla;
  });
});
