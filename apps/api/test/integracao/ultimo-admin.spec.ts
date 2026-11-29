import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { iniciarAmbiente, type Ambiente } from '../suporte/ambiente.js';
import { criarEquipe } from '../suporte/us3.js';

/** US6 — o sistema nunca fica sem quem administre nem sem quem autorize (FR-034). */
describe('último administrador e último autorizador (US6)', () => {
  let amb: Ambiente;
  beforeAll(async () => {
    amb = await iniciarAmbiente();
  });
  afterAll(async () => amb.fechar());
  beforeEach(async () => {
    await amb.limpar();
  });

  const idDe = async (usuario: string) =>
    (await amb.prisma.servidor.findUniqueOrThrow({ where: { username: usuario } })).id;
  const perfilId = async (nome: string) =>
    (await amb.prisma.perfil.findUniqueOrThrow({ where: { nome } })).id;
  const codigo = (r: { body: { erro: { codigo: string } } }) => r.body.erro.codigo;

  it('não deixa desativar nem trocar o perfil do único administrador', async () => {
    const { ana } = await criarEquipe(amb);
    const id = await idDe('ana');
    await ana
      .post(`/api/v1/servidores/${id}/desativacao`)
      .send({})
      .expect(409)
      .expect((r) => expect(codigo(r)).toBe('ULTIMO_ADMINISTRADOR'));
    await ana
      .patch(`/api/v1/servidores/${id}/perfis`)
      .send({ perfis: [await perfilId('Atendimento')] })
      .expect(409)
      .expect((r) => expect(codigo(r)).toBe('ULTIMO_ADMINISTRADOR'));
    expect((await amb.prisma.servidor.findUniqueOrThrow({ where: { id } })).ativo).toBe(true);
    expect(await amb.prisma.servidorPerfil.count({ where: { servidorId: id } })).toBe(1);
  });

  it('permite quando existe outro administrador ativo', async () => {
    const { ana } = await criarEquipe(amb);
    await amb.criarServidor({ usuario: 'beto', perfis: ['Administrador'] });
    await ana
      .post(`/api/v1/servidores/${await idDe('beto')}/desativacao`)
      .send({})
      .expect(200);
  });

  it('administrador desativado não conta como administrador', async () => {
    const { ana } = await criarEquipe(amb);
    const beto = await amb.criarServidor({ usuario: 'beto', perfis: ['Administrador'] });
    await ana.post(`/api/v1/servidores/${beto.id}/desativacao`).send({}).expect(200);
    await ana
      .post(`/api/v1/servidores/${await idDe('ana')}/desativacao`)
      .send({})
      .expect(409);
  });

  it('protege também o último autorizador', async () => {
    const { ana } = await criarEquipe(amb);
    const id = await idDe('rafael');
    await ana
      .post(`/api/v1/servidores/${id}/desativacao`)
      .send({})
      .expect(409)
      .expect((r) => expect(codigo(r)).toBe('ULTIMO_AUTORIZADOR'));
    await ana
      .patch(`/api/v1/servidores/${id}/perfis`)
      .send({ perfis: [await perfilId('Recepção')] })
      .expect(409)
      .expect((r) => expect(codigo(r)).toBe('ULTIMO_AUTORIZADOR'));
    // com outro autorizador, a troca passa
    await amb.criarServidor({ usuario: 'sonia', perfis: ['Autorizador'] });
    await ana
      .patch(`/api/v1/servidores/${id}/perfis`)
      .send({ perfis: [await perfilId('Recepção')] })
      .expect(200);
  });

  it('sem nenhum autorizador cadastrado, outras alterações não são barradas', async () => {
    const { ana } = await criarEquipe(amb);
    await amb.prisma.servidor.update({
      where: { id: await idDe('rafael') },
      data: { ativo: false },
    });
    await ana
      .post(`/api/v1/servidores/${await idDe('carla')}/desativacao`)
      .send({})
      .expect(200);
  });

  it('dois administradores se desativando ao mesmo tempo: um deles sempre sobra', async () => {
    const { ana } = await criarEquipe(amb);
    await amb.criarServidor({ usuario: 'beto', perfis: ['Administrador'] });
    const beto = await amb.entrar('beto');
    const idAna = await idDe('ana');
    const idBeto = await idDe('beto');

    const [r1, r2] = await Promise.all([
      ana.post(`/api/v1/servidores/${idBeto}/desativacao`).send({}),
      beto.post(`/api/v1/servidores/${idAna}/desativacao`).send({}),
    ]);
    const statuses = [r1.status, r2.status];
    expect(statuses.filter((s) => s === 200)).toHaveLength(1);
    expect(statuses.filter((s) => s === 409 || s === 401)).toHaveLength(1);
    const ativos = await amb.prisma.servidor.count({
      where: { ativo: true, perfis: { some: { perfil: { nome: 'Administrador' } } } },
    });
    expect(ativos).toBe(1);
  });

  it('edição de perfil também não pode deixar o sistema sem administrador nem autorizador', async () => {
    const { ana } = await criarEquipe(amb);
    const perfis = await ana.get('/api/v1/perfis').expect(200);
    const autorizador = perfis.body.find((p: { nome: string }) => p.nome === 'Autorizador');
    const semAprovar = autorizador.permissoes.filter((p: string) => p !== 'aprovar_indicacao');
    await ana
      .put(`/api/v1/perfis/${autorizador.id}`)
      .send({ nome: 'Autorizador', permissoes: semAprovar })
      .expect(409)
      .expect((r) => expect(codigo(r)).toBe('ULTIMO_AUTORIZADOR'));

    const admin = perfis.body.find((p: { nome: string }) => p.nome === 'Administrador');
    const semServidores = admin.permissoes.filter((p: string) => p !== 'gerir_servidores');
    await ana
      .put(`/api/v1/perfis/${admin.id}`)
      .send({ nome: 'Administrador', permissoes: semServidores })
      .expect(409)
      .expect((r) => expect(codigo(r)).toBe('ULTIMO_ADMINISTRADOR'));
  });
});
