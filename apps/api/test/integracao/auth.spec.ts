import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { CanalEmail } from '../../src/comum/notificacoes/canal-email.js';
import { iniciarAmbiente, SENHA_PADRAO, type Ambiente } from '../suporte/ambiente.js';

describe('login da equipe: usuário e senha, sem LDAP (FR-033, FR-035)', () => {
  let amb: Ambiente;
  beforeAll(async () => {
    amb = await iniciarAmbiente();
  });
  afterAll(async () => amb.fechar());
  beforeEach(async () => {
    await amb.limpar();
    await amb.semearPerfis();
  });

  const entrar = (usuario: string, senha: string) =>
    amb.http().post('/api/v1/auth/sign-in/username').send({ usuario, senha });

  it('entra com usuário e senha; o cookie de sessão é HttpOnly e SameSite=Lax', async () => {
    await amb.criarServidor({ usuario: 'ana', perfis: ['Administrador'] });
    const res = await entrar('ana', SENHA_PADRAO).expect(200);
    expect(res.body).toEqual({ deveTrocarSenha: false });
    const cookie = (res.headers['set-cookie'] as unknown as string[]).join(';');
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(JSON.stringify(res.body)).not.toContain(SENHA_PADRAO);
  });

  it('o usuário não diferencia maiúsculas de minúsculas', async () => {
    await amb.criarServidor({ usuario: 'ana' });
    await entrar('ANA', SENHA_PADRAO).expect(200);
  });

  it('senha errada e usuário inexistente dão a mesma resposta (sem enumerar contas)', async () => {
    await amb.criarServidor({ usuario: 'ana' });
    const a = await entrar('ana', 'senha-errada-123').expect(401);
    const b = await entrar('naoexiste', 'qualquer-senha-123').expect(401);
    const c = await entrar('nome-invalido!', 'qualquer-senha-123').expect(401);
    expect(a.body).toEqual(b.body);
    expect(a.body).toEqual(c.body);
    expect(a.body.erro.codigo).toBe('CREDENCIAIS_INVALIDAS');
  });

  it('não existe cadastro aberto: criar conta por fora do administrador não funciona', async () => {
    const res = await amb
      .http()
      .post('/api/v1/auth/sign-up/email')
      .send({ email: 'intruso@teste.local', password: 'uma-senha-bem-longa-1', name: 'Intruso' });
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(await amb.prisma.servidor.count({ where: { email: 'intruso@teste.local' } })).toBe(0);
  });

  it('bloqueia a conta por 15 min após 5 senhas erradas, mesmo com a senha certa depois', async () => {
    await amb.criarServidor({ usuario: 'ana' });
    for (let i = 0; i < 5; i++) await entrar('ana', 'senha-errada-123').expect(401);
    const bloqueada = await entrar('ana', SENHA_PADRAO).expect(429);
    expect(bloqueada.body.erro.codigo).toBe('CONTA_BLOQUEADA');
    const ate = new Date(bloqueada.body.erro.ate).getTime() - Date.now();
    expect(ate).toBeGreaterThan(14 * 60 * 1000);
    expect(ate).toBeLessThanOrEqual(15 * 60 * 1000);
  });

  it('depois do prazo o bloqueio cai e os contadores zeram', async () => {
    const { id } = await amb.criarServidor({ usuario: 'ana' });
    for (let i = 0; i < 5; i++) await entrar('ana', 'senha-errada-123');
    await amb.prisma.servidor.update({
      where: { id },
      data: { bloqueadoAte: new Date(Date.now() - 1000) },
    });
    await entrar('ana', SENHA_PADRAO).expect(200);
    const s = await amb.prisma.servidor.findUniqueOrThrow({ where: { id } });
    expect(s.tentativasFalhas).toBe(0);
    expect(s.bloqueadoAte).toBeNull();
  });

  it('acerto antes do limite zera a contagem de erros', async () => {
    const { id } = await amb.criarServidor({ usuario: 'ana' });
    for (let i = 0; i < 4; i++) await entrar('ana', 'senha-errada-123');
    await entrar('ana', SENHA_PADRAO).expect(200);
    expect((await amb.prisma.servidor.findUniqueOrThrow({ where: { id } })).tentativasFalhas).toBe(
      0,
    );
    await entrar('ana', 'senha-errada-123').expect(401); // recomeça do 1, não bloqueia
  });

  describe('senha provisória (US6, cenário 1)', () => {
    it('obriga a trocar a senha antes de qualquer outra coisa', async () => {
      await amb.criarServidor({ usuario: 'novo', perfis: ['Atendimento'], deveTrocarSenha: true });
      const agente = await amb.entrar('novo');
      const login = await entrar('novo', SENHA_PADRAO).expect(200);
      expect(login.body.deveTrocarSenha).toBe(true);
      const eu = await agente.get('/api/v1/eu').expect(200); // /eu continua liberado
      expect(eu.body.deveTrocarSenha).toBe(true);
    });

    it('recusa nova senha com menos de 12 caracteres', async () => {
      await amb.criarServidor({ usuario: 'novo', deveTrocarSenha: true });
      const agente = await amb.entrar('novo');
      const res = await agente
        .post('/api/v1/auth/change-password')
        .send({ senhaAtual: SENHA_PADRAO, novaSenha: 'curta123' })
        .expect(400);
      expect(res.body.erro.codigo).toBe('SENHA_FRACA');
    });

    it('recusa senha atual incorreta', async () => {
      await amb.criarServidor({ usuario: 'novo', deveTrocarSenha: true });
      const agente = await amb.entrar('novo');
      const res = await agente
        .post('/api/v1/auth/change-password')
        .send({ senhaAtual: 'nao-e-essa-senha-1', novaSenha: 'uma-senha-nova-bem-longa' })
        .expect(400);
      expect(res.body.erro.codigo).toBe('SENHA_ATUAL_INCORRETA');
    });

    it('troca a senha, libera o acesso e a senha antiga deixa de valer', async () => {
      await amb.criarServidor({ usuario: 'novo', deveTrocarSenha: true });
      const agente = await amb.entrar('novo');
      await agente
        .post('/api/v1/auth/change-password')
        .send({ senhaAtual: SENHA_PADRAO, novaSenha: 'uma-senha-nova-bem-longa' })
        .expect(200);
      const eu = await agente.get('/api/v1/eu').expect(200);
      expect(eu.body.deveTrocarSenha).toBe(false);
      await entrar('novo', SENHA_PADRAO).expect(401);
      await entrar('novo', 'uma-senha-nova-bem-longa').expect(200);
    });

    it('a troca de senha encerra as outras sessões', async () => {
      await amb.criarServidor({ usuario: 'novo' });
      const a = await amb.entrar('novo');
      const b = await amb.entrar('novo');
      await a
        .post('/api/v1/auth/change-password')
        .send({ senhaAtual: SENHA_PADRAO, novaSenha: 'uma-senha-nova-bem-longa' })
        .expect(200);
      await a.get('/api/v1/eu').expect(200);
      await b.get('/api/v1/eu').expect(401);
    });
  });

  describe('desativar conta (FR-035; US6 cenário 4)', () => {
    it('derruba a sessão aberta na hora e recusa novos logins', async () => {
      const { id } = await amb.criarServidor({ usuario: 'ana' });
      const agente = await amb.entrar('ana');
      await agente.get('/api/v1/eu').expect(200);
      await amb.contas.desativar(id);
      await agente.get('/api/v1/eu').expect(401);
      const res = await entrar('ana', SENHA_PADRAO).expect(403);
      expect(res.body.erro.codigo).toBe('CONTA_DESATIVADA');
      expect(await amb.prisma.sessao.count({ where: { userId: id } })).toBe(0);
    });

    it('conta desativada com senha errada continua dando só "credenciais inválidas"', async () => {
      const { id } = await amb.criarServidor({ usuario: 'ana' });
      await amb.contas.desativar(id);
      const res = await entrar('ana', 'senha-errada-123').expect(401);
      expect(res.body.erro.codigo).toBe('CREDENCIAIS_INVALIDAS');
    });

    it('reativar devolve o acesso', async () => {
      const { id } = await amb.criarServidor({ usuario: 'ana' });
      await amb.contas.desativar(id);
      await amb.contas.reativar(id);
      await entrar('ana', SENHA_PADRAO).expect(200);
    });

    it('mesmo sem apagar a sessão, o guard recusa conta inativa', async () => {
      const { id } = await amb.criarServidor({ usuario: 'ana' });
      const agente = await amb.entrar('ana');
      await amb.prisma.servidor.update({ where: { id }, data: { ativo: false } });
      await agente.get('/api/v1/eu').expect(401);
    });
  });

  describe('sessão', () => {
    it('sem login, /eu dá 401 com o formato padrão de erro', async () => {
      const res = await amb.http().get('/api/v1/eu').expect(401);
      expect(res.body).toEqual({
        erro: { codigo: 'NAO_AUTENTICADO', mensagem: 'É preciso entrar para continuar.' },
      });
    });

    it('sessão vencida por inatividade (8 h) deixa de valer', async () => {
      const { id } = await amb.criarServidor({ usuario: 'ana' });
      const agente = await amb.entrar('ana');
      await agente.get('/api/v1/eu').expect(200);
      await amb.prisma.sessao.updateMany({
        where: { userId: id },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });
      await agente.get('/api/v1/eu').expect(401);
    });

    it('sair encerra a sessão', async () => {
      await amb.criarServidor({ usuario: 'ana' });
      const agente = await amb.entrar('ana');
      await agente.post('/api/v1/auth/sign-out').send({}).expect(200);
      await agente.get('/api/v1/eu').expect(401);
    });

    it('a senha nunca fica em texto no banco', async () => {
      const { id } = await amb.criarServidor({ usuario: 'ana' });
      const conta = await amb.prisma.conta.findFirstOrThrow({ where: { userId: id } });
      expect(conta.password).toBeTruthy();
      expect(conta.password).not.toContain(SENHA_PADRAO);
    });
  });
});

describe('redefinição de senha por e-mail', () => {
  let amb: Ambiente;
  beforeAll(async () => {
    amb = await iniciarAmbiente();
  });
  afterAll(async () => amb.fechar());
  beforeEach(async () => {
    await amb.limpar();
    await amb.semearPerfis();
  });

  it('envia o link pelo canal de e-mail e não revela se o e-mail existe', async () => {
    await amb.criarServidor({ usuario: 'ana' });
    const canal = amb.app.get(CanalEmail);
    canal.enviadas.length = 0;
    const pedir = (email: string) =>
      amb
        .http()
        .post('/api/v1/auth/request-password-reset')
        .send({ email, redirectTo: 'http://localhost/redefinir' });
    const existe = await pedir('ana@teste.local');
    const nao = await pedir('ninguem@teste.local');
    expect(existe.status).toBe(nao.status);
    expect(existe.body).toEqual(nao.body);
    await vi.waitFor(() => expect(canal.enviadas).toHaveLength(1));
    expect(canal.enviadas[0]!.para).toBe('ana@teste.local');
    expect(canal.enviadas[0]!.texto).toMatch(/https?:\/\//);
  });
});
