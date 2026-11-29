import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { CanalEmail } from '../../src/comum/notificacoes/canal-email.js';
import { iniciarAmbiente, type Ambiente } from '../suporte/ambiente.js';
import { criarEquipe } from '../suporte/us3.js';

/** US6 — equipe: contas de servidores criadas, desativadas e redefinidas só pelo administrador. */
describe('equipe: servidores (US6, FR-033/FR-035)', () => {
  let amb: Ambiente;
  let canal: CanalEmail;
  beforeAll(async () => {
    amb = await iniciarAmbiente();
    canal = amb.app.get(CanalEmail);
  });
  afterAll(async () => amb.fechar());
  beforeEach(async () => {
    await amb.limpar();
    canal.enviadas.length = 0;
  });

  const perfilId = async (nome: string) =>
    (await amb.prisma.perfil.findUniqueOrThrow({ where: { nome } })).id;
  const senhaDoEmail = () => /Senha provisória: (\S+)/.exec(canal.enviadas.at(-1)!.texto)?.[1];

  it('cria a conta com senha provisória enviada por e-mail e troca obrigatória', async () => {
    const { ana } = await criarEquipe(amb);
    const r = await ana
      .post('/api/v1/servidores')
      .send({
        usuario: 'Marina.Souza',
        nome: 'Marina Souza',
        email: 'Marina@Prefeitura.Local',
        perfis: [await perfilId('Atendimento')],
      })
      .expect(201);
    expect(r.body).toMatchObject({
      usuario: 'marina.souza',
      email: 'marina@prefeitura.local',
      ativo: true,
      deveTrocarSenha: true,
      perfis: [{ nome: 'Atendimento' }],
    });
    expect(JSON.stringify(r.body)).not.toContain('senha');

    expect(canal.enviadas).toHaveLength(1);
    expect(canal.enviadas[0]!.para).toBe('marina@prefeitura.local');
    const provisoria = senhaDoEmail();
    expect(provisoria).toBeTruthy();

    const entrada = await amb
      .http()
      .post('/api/v1/auth/sign-in/username')
      .set('X-Coworking-CSRF', '1')
      .send({ usuario: 'marina.souza', senha: provisoria });
    expect(entrada.status).toBe(200);
    expect(entrada.body.deveTrocarSenha).toBe(true);
  });

  it('audita a criação sem gravar a senha', async () => {
    const { ana } = await criarEquipe(amb);
    await ana
      .post('/api/v1/servidores')
      .send({
        usuario: 'marina',
        nome: 'Marina Souza',
        email: 'marina@prefeitura.local',
        perfis: [await perfilId('Recepção')],
      })
      .expect(201);
    const registro = await amb.prisma.registroAuditoria.findFirstOrThrow({
      where: { acao: 'servidor.criar' },
    });
    expect(registro.entidade).toBe('servidor');
    expect(JSON.stringify(registro.depois)).not.toContain(senhaDoEmail()!);
    expect(JSON.stringify(registro.depois)).toContain('marina');
  });

  it('só quem tem gerir_servidores gerencia contas', async () => {
    const { carla } = await criarEquipe(amb);
    const corpo = {
      usuario: 'marina',
      nome: 'Marina Souza',
      email: 'marina@prefeitura.local',
      perfis: [await perfilId('Recepção')],
    };
    await carla.post('/api/v1/servidores').send(corpo).expect(403);
    await carla.get('/api/v1/servidores').expect(403);
  });

  it('Atendimento não aprova nem decide; Recepção só consulta (matriz de permissões)', async () => {
    const { carla, bruno } = await criarEquipe(amb);
    const eu = async (agente: typeof carla) => (await agente.get('/api/v1/eu').expect(200)).body;
    const atendimento = await eu(carla);
    expect(atendimento.permissoes).not.toContain('aprovar_indicacao');
    expect(atendimento.permissoes).not.toContain('registrar_decisao');
    expect(atendimento.permissoes).toContain('emitir_autorizacao');
    expect((await eu(bruno)).permissoes).toEqual(['consultar_situacao']);
  });

  it('recusa usuário ou e-mail repetido e perfil inexistente', async () => {
    const { ana } = await criarEquipe(amb);
    const perfis = [await perfilId('Recepção')];
    const base = { nome: 'Marina Souza', perfis };
    await ana
      .post('/api/v1/servidores')
      .send({ ...base, usuario: 'carla', email: 'outra@prefeitura.local' })
      .expect(409)
      .expect((r) => expect(r.body.erro.codigo).toBe('USUARIO_DUPLICADO'));
    await ana
      .post('/api/v1/servidores')
      .send({ ...base, usuario: 'marina', email: 'carla@teste.local' })
      .expect(409)
      .expect((r) => expect(r.body.erro.codigo).toBe('EMAIL_DUPLICADO'));
    await ana
      .post('/api/v1/servidores')
      .send({
        ...base,
        usuario: 'marina',
        email: 'marina@prefeitura.local',
        perfis: ['nao-existe'],
      })
      .expect(422)
      .expect((r) => expect(r.body.erro.codigo).toBe('PERFIL_INEXISTENTE'));
    await ana
      .post('/api/v1/servidores')
      .send({ ...base, usuario: 'marina', email: 'marina@prefeitura.local', perfis: [] })
      .expect(400);
  });

  it('lista os servidores com perfis e situação', async () => {
    const { ana } = await criarEquipe(amb);
    const r = await ana.get('/api/v1/servidores').expect(200);
    expect(r.body.map((s: { usuario: string }) => s.usuario).sort()).toEqual([
      'ana',
      'bruno',
      'carla',
      'rafael',
    ]);
    const carla = r.body.find((s: { usuario: string }) => s.usuario === 'carla');
    expect(carla.perfis.map((p: { nome: string }) => p.nome)).toEqual(['Atendimento']);
  });

  it('desativar encerra as sessões na hora e impede novo login; reativar devolve o acesso', async () => {
    const { ana, carla } = await criarEquipe(amb);
    await carla.get('/api/v1/eu').expect(200);
    const id = (await amb.prisma.servidor.findUniqueOrThrow({ where: { username: 'carla' } })).id;

    await ana.post(`/api/v1/servidores/${id}/desativacao`).send({}).expect(200);
    await carla.get('/api/v1/eu').expect(401);
    const bloqueado = await amb
      .http()
      .post('/api/v1/auth/sign-in/username')
      .set('X-Coworking-CSRF', '1')
      .send({ usuario: 'carla', senha: 'senha-de-teste-123' });
    expect(bloqueado.status).not.toBe(200);

    await ana.post(`/api/v1/servidores/${id}/reativacao`).send({}).expect(200);
    await amb.entrar('carla');
    const acoes = (await amb.prisma.registroAuditoria.findMany()).map((x) => x.acao);
    expect(acoes).toContain('servidor.desativar');
    expect(acoes).toContain('servidor.reativar');
  });

  it('troca de perfil vale na próxima requisição e fica auditada', async () => {
    const { ana, bruno } = await criarEquipe(amb);
    await bruno.get('/api/v1/servidores').expect(403);
    const id = (await amb.prisma.servidor.findUniqueOrThrow({ where: { username: 'bruno' } })).id;
    await ana
      .patch(`/api/v1/servidores/${id}/perfis`)
      .send({ perfis: [await perfilId('Administrador')] })
      .expect(200)
      .expect((r) => expect(r.body.perfis).toMatchObject([{ nome: 'Administrador' }]));
    await bruno.get('/api/v1/servidores').expect(200);
    const registro = await amb.prisma.registroAuditoria.findFirstOrThrow({
      where: { acao: 'servidor.perfis_alterar', entidadeId: id },
    });
    expect(registro.antes).toMatchObject({ perfis: ['Recepção'] });
    expect(registro.depois).toMatchObject({ perfis: ['Administrador'] });
  });

  it('redefinição pelo administrador gera senha provisória nova, encerra sessões e exige troca', async () => {
    const { ana, carla } = await criarEquipe(amb);
    const id = (await amb.prisma.servidor.findUniqueOrThrow({ where: { username: 'carla' } })).id;
    canal.enviadas.length = 0;
    await ana.post(`/api/v1/servidores/${id}/redefinicao-senha`).send({}).expect(200);
    await carla.get('/api/v1/eu').expect(401);
    expect(canal.enviadas).toHaveLength(1);
    expect(canal.enviadas[0]!.para).toBe('carla@teste.local');

    const velha = await amb
      .http()
      .post('/api/v1/auth/sign-in/username')
      .set('X-Coworking-CSRF', '1')
      .send({ usuario: 'carla', senha: 'senha-de-teste-123' });
    expect(velha.status).not.toBe(200);
    const nova = await amb
      .http()
      .post('/api/v1/auth/sign-in/username')
      .set('X-Coworking-CSRF', '1')
      .send({ usuario: 'carla', senha: senhaDoEmail() });
    expect(nova.status).toBe(200);
    expect(nova.body.deveTrocarSenha).toBe(true);
  });

  it('responde 404 para servidor inexistente', async () => {
    const { ana } = await criarEquipe(amb);
    await ana.post('/api/v1/servidores/nao-existe/desativacao').send({}).expect(404);
    await ana.post('/api/v1/servidores/nao-existe/redefinicao-senha').send({}).expect(404);
  });
});
