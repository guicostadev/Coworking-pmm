import { PERMISSOES_PERFIL_PADRAO } from '@coworking/contratos';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { iniciarAmbiente, type Ambiente } from '../suporte/ambiente.js';
import { criarEquipe } from '../suporte/us3.js';

/** US6 — perfis configuráveis e matriz de permissões (FR-034). */
describe('perfis e permissões (US6)', () => {
  let amb: Ambiente;
  beforeAll(async () => {
    amb = await iniciarAmbiente();
  });
  afterAll(async () => amb.fechar());
  beforeEach(async () => {
    await amb.limpar();
  });

  const codigo = (r: { body: { erro: { codigo: string } } }) => r.body.erro.codigo;

  it('lista os perfis padrão com suas permissões', async () => {
    const { ana } = await criarEquipe(amb);
    const r = await ana.get('/api/v1/perfis').expect(200);
    const recepcao = r.body.find((p: { nome: string }) => p.nome === 'Recepção');
    expect(recepcao).toMatchObject({ sistema: true, permissoes: ['consultar_situacao'] });
    const admin = r.body.find((p: { nome: string }) => p.nome === 'Administrador');
    expect([...admin.permissoes].sort()).toEqual(
      [...PERMISSOES_PERFIL_PADRAO.Administrador].sort(),
    );
  });

  it('só quem tem gerir_perfis vê e altera perfis', async () => {
    const { carla } = await criarEquipe(amb);
    await carla.get('/api/v1/perfis').expect(403);
    await carla.post('/api/v1/perfis').send({ nome: 'X', permissoes: [] }).expect(403);
  });

  it('cria um perfil novo e o servidor ganha as permissões dele', async () => {
    const { ana, bruno } = await criarEquipe(amb);
    const criado = await ana
      .post('/api/v1/perfis')
      .send({ nome: 'Cadastro', permissoes: ['cadastrar_pessoas', 'consultar_situacao'] })
      .expect(201);
    expect(criado.body).toMatchObject({ nome: 'Cadastro', sistema: false });
    expect([...criado.body.permissoes].sort()).toEqual(['cadastrar_pessoas', 'consultar_situacao']);

    const id = (await amb.prisma.servidor.findUniqueOrThrow({ where: { username: 'bruno' } })).id;
    await bruno.post('/api/v1/organizacoes').send({}).expect(403);
    await ana
      .patch(`/api/v1/servidores/${id}/perfis`)
      .send({ perfis: [criado.body.id] })
      .expect(200);
    // agora passa da permissão (e falha só na validação do corpo)
    await bruno.post('/api/v1/organizacoes').send({}).expect(400);
  });

  it('alterar as permissões de um perfil vale já para quem está logado', async () => {
    const { ana, carla } = await criarEquipe(amb);
    const perfis = await ana.get('/api/v1/perfis').expect(200);
    const atendimento = perfis.body.find((p: { nome: string }) => p.nome === 'Atendimento');
    await carla.post('/api/v1/organizacoes').send({}).expect(400);
    await ana
      .put(`/api/v1/perfis/${atendimento.id}`)
      .send({
        nome: 'Atendimento',
        permissoes: atendimento.permissoes.filter((p: string) => p !== 'cadastrar_pessoas'),
      })
      .expect(200);
    await carla.post('/api/v1/organizacoes').send({}).expect(403);
  });

  it('audita criação e alteração com permissões antes e depois', async () => {
    const { ana } = await criarEquipe(amb);
    const criado = await ana
      .post('/api/v1/perfis')
      .send({ nome: 'Leitura', permissoes: ['consultar_situacao'] })
      .expect(201);
    await ana
      .put(`/api/v1/perfis/${criado.body.id}`)
      .send({ nome: 'Leitura ampla', permissoes: ['consultar_situacao', 'ver_ficha_completa'] })
      .expect(200);
    const alterar = await amb.prisma.registroAuditoria.findFirstOrThrow({
      where: { acao: 'perfil.alterar', entidadeId: criado.body.id },
    });
    expect(alterar.antes).toMatchObject({ nome: 'Leitura', permissoes: ['consultar_situacao'] });
    expect(alterar.depois).toMatchObject({
      nome: 'Leitura ampla',
      permissoes: ['consultar_situacao', 'ver_ficha_completa'],
    });
    expect(await amb.prisma.registroAuditoria.count({ where: { acao: 'perfil.criar' } })).toBe(1);
  });

  it('recusa nome repetido, permissão desconhecida e nome vazio', async () => {
    const { ana } = await criarEquipe(amb);
    await ana
      .post('/api/v1/perfis')
      .send({ nome: 'Recepção', permissoes: [] })
      .expect(409)
      .expect((r) => expect(codigo(r)).toBe('NOME_DUPLICADO'));
    await ana
      .post('/api/v1/perfis')
      .send({ nome: 'Novo', permissoes: ['voar'] })
      .expect(400);
    await ana.post('/api/v1/perfis').send({ nome: ' ', permissoes: [] }).expect(400);

    const criado = await ana
      .post('/api/v1/perfis')
      .send({ nome: 'Novo', permissoes: [] })
      .expect(201);
    await ana
      .put(`/api/v1/perfis/${criado.body.id}`)
      .send({ nome: 'Recepção', permissoes: [] })
      .expect(409)
      .expect((r) => expect(codigo(r)).toBe('NOME_DUPLICADO'));
    await ana
      .put('/api/v1/perfis/nao-existe')
      .send({ nome: 'Perfil Y', permissoes: [] })
      .expect(404);
  });

  it('o Administrador nunca perde gerir_perfis e os perfis padrão não mudam de nome', async () => {
    const { ana } = await criarEquipe(amb);
    const perfis = await ana.get('/api/v1/perfis').expect(200);
    const admin = perfis.body.find((p: { nome: string }) => p.nome === 'Administrador');
    await ana
      .put(`/api/v1/perfis/${admin.id}`)
      .send({
        nome: 'Administrador',
        permissoes: admin.permissoes.filter((p: string) => p !== 'gerir_perfis'),
      })
      .expect(409)
      .expect((r) => expect(codigo(r)).toBe('ADMIN_SEM_GERIR_PERFIS'));

    const recepcao = perfis.body.find((p: { nome: string }) => p.nome === 'Recepção');
    await ana
      .put(`/api/v1/perfis/${recepcao.id}`)
      .send({ nome: 'Portaria', permissoes: recepcao.permissoes })
      .expect(409)
      .expect((r) => expect(codigo(r)).toBe('PERFIL_DO_SISTEMA_NAO_RENOMEAVEL'));

    // alterar outras permissões do perfil padrão continua permitido
    await ana
      .put(`/api/v1/perfis/${recepcao.id}`)
      .send({ nome: 'Recepção', permissoes: ['consultar_situacao', 'registrar_aceite_terminal'] })
      .expect(200);
  });
});
