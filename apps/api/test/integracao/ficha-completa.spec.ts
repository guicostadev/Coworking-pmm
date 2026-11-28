import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { iniciarAmbiente, type Ambiente } from '../suporte/ambiente.js';
import { cpfDeTeste } from '../suporte/us1.js';
import { cadastrarPessoa, organizacaoValida, pessoaValida } from '../suporte/us2.js';

describe('ficha completa auditada (US2, FR-013, FR-039, SC-008)', () => {
  let amb: Ambiente;
  let dir: string;
  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), 'cowork-ficha-'));
    process.env.ARQUIVOS_DIR = dir;
    amb = await iniciarAmbiente();
  });
  afterAll(async () => {
    await amb.fechar();
    await rm(dir, { recursive: true, force: true });
    delete process.env.ARQUIVOS_DIR;
  });
  beforeEach(async () => {
    await amb.limpar();
    await amb.semearPerfis();
    await amb.criarServidor({ usuario: 'carla', perfis: ['Atendimento'] });
    await amb.criarServidor({ usuario: 'bruno', perfis: ['Recepção'] });
  });

  it('o resumo vale para quem consulta; a ficha completa é negada à Recepção com 403', async () => {
    const carla = await amb.entrar('carla');
    const bruno = await amb.entrar('bruno');
    const { body } = await cadastrarPessoa(carla, pessoaValida(0)).expect(201);

    const resumo = await bruno.get(`/api/v1/pessoas/${body.id}`).expect(200);
    expect(resumo.body.cpfMascarado).toBe('***.982.247-**');
    expect(resumo.body).not.toHaveProperty('cpf');
    expect(resumo.body).not.toHaveProperty('telefone');
    expect(resumo.body).not.toHaveProperty('nascimento');

    const negada = await bruno
      .get(`/api/v1/pessoas/${body.id}`)
      .query({ ficha: 'completa' })
      .expect(403);
    expect(negada.body.erro.codigo).toBe('SEM_PERMISSAO');
    expect(
      await amb.prisma.registroAuditoria.count({ where: { acao: 'pessoa.ver_ficha_completa' } }),
    ).toBe(0);
  });

  it('a ficha completa mostra os dados decifrados e cada abertura vai para o log sem CPF', async () => {
    const carla = await amb.entrar('carla');
    const { body } = await cadastrarPessoa(carla, pessoaValida(0)).expect(201);
    const f = await carla
      .get(`/api/v1/pessoas/${body.id}`)
      .query({ ficha: 'completa' })
      .expect(200);
    expect(f.body).toMatchObject({
      cpf: cpfDeTeste(0),
      nascimento: '2000-05-10',
      telefone: '44999990000',
      email: 'marina0@exemplo.gov.br',
      vinculos: [],
    });
    await carla.get(`/api/v1/pessoas/${body.id}`).query({ ficha: 'completa' }).expect(200);
    const registros = await amb.prisma.registroAuditoria.findMany({
      where: { acao: 'pessoa.ver_ficha_completa' },
    });
    expect(registros).toHaveLength(2);
    expect(registros[0]).toMatchObject({ entidade: 'pessoa', entidadeId: body.id });
    expect(JSON.stringify(registros)).not.toContain(cpfDeTeste(0));
  });

  it('pessoa inexistente dá 404 e parâmetro de ficha desconhecido dá 400', async () => {
    const carla = await amb.entrar('carla');
    await carla.get('/api/v1/pessoas/inexistente').expect(404);
    const { body } = await cadastrarPessoa(carla, pessoaValida(0)).expect(201);
    await carla.get(`/api/v1/pessoas/${body.id}`).query({ ficha: 'xyz' }).expect(400);
  });

  it('o mesmo vale para a organização', async () => {
    const carla = await amb.entrar('carla');
    const bruno = await amb.entrar('bruno');
    const org = await carla
      .post('/api/v1/organizacoes')
      .send(organizacaoValida({ telefone: '(44) 3000-0000' }))
      .expect(201);
    const resumo = await bruno.get(`/api/v1/organizacoes/${org.body.id}`).expect(200);
    expect(resumo.body).not.toHaveProperty('email');
    expect(resumo.body).not.toHaveProperty('telefone');
    await bruno.get(`/api/v1/organizacoes/${org.body.id}`).query({ ficha: 'completa' }).expect(403);
    const completa = await carla
      .get(`/api/v1/organizacoes/${org.body.id}`)
      .query({ ficha: 'completa' })
      .expect(200);
    expect(completa.body).toMatchObject({
      email: 'contato@caronas.com.br',
      telefone: '(44) 3000-0000',
    });
    expect(
      await amb.prisma.registroAuditoria.count({
        where: { acao: 'organizacao.ver_ficha_completa' },
      }),
    ).toBe(1);
  });
});
