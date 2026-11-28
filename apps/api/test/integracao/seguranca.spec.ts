import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { iniciarAmbiente, SENHA_PADRAO, type Ambiente } from '../suporte/ambiente.js';

describe('proteção contra requisições forjadas (CSRF)', () => {
  let amb: Ambiente;
  beforeAll(async () => {
    amb = await iniciarAmbiente();
  });
  afterAll(async () => amb.fechar());
  beforeEach(async () => {
    await amb.limpar();
    await amb.semearPerfis();
  });

  it('recusa método que altera dados vindo de outra origem', async () => {
    const res = await amb
      .http()
      .post('/api/v1/auth/sign-in/username')
      .set('Origin', 'https://site-malicioso.example')
      .send({ usuario: 'ana', senha: SENHA_PADRAO })
      .expect(403);
    expect(res.body.erro.codigo).toBe('ORIGEM_NAO_PERMITIDA');
  });

  it('aceita a origem do próprio sistema', async () => {
    await amb.criarServidor({ usuario: 'ana' });
    await amb
      .http()
      .post('/api/v1/auth/sign-in/username')
      .set('Origin', 'http://localhost')
      .send({ usuario: 'ana', senha: SENHA_PADRAO })
      .expect(200);
  });

  it('com cookie de sessão e sem Origin, exige o cabeçalho de proteção', async () => {
    await amb.criarServidor({ usuario: 'ana' });
    const login = await amb
      .http()
      .post('/api/v1/auth/sign-in/username')
      .send({ usuario: 'ana', senha: SENHA_PADRAO })
      .expect(200);
    const cookie = (login.headers['set-cookie'] as unknown as string[]).map(
      (c) => c.split(';')[0]!,
    );
    const sem = await amb
      .http()
      .post('/api/v1/auth/sign-out')
      .set('Cookie', cookie)
      .send({})
      .expect(403);
    expect(sem.body.erro.codigo).toBe('CSRF_AUSENTE');
    await amb
      .http()
      .post('/api/v1/auth/sign-out')
      .set('Cookie', cookie)
      .set('X-Coworking-CSRF', '1')
      .send({})
      .expect(200);
  });

  it('leituras (GET) não são barradas', async () => {
    await amb
      .http()
      .get('/api/v1/saude')
      .set('Origin', 'https://site-malicioso.example')
      .expect(200);
  });
});

describe('limite de tentativas de login por origem de rede', () => {
  let amb: Ambiente;
  const anterior = process.env.LIMITE_LOGIN_POR_MINUTO;
  beforeAll(async () => {
    process.env.LIMITE_LOGIN_POR_MINUTO = '4';
    amb = await iniciarAmbiente();
  });
  afterAll(async () => {
    await amb.fechar();
    if (anterior === undefined) delete process.env.LIMITE_LOGIN_POR_MINUTO;
    else process.env.LIMITE_LOGIN_POR_MINUTO = anterior;
  });

  it('depois do limite responde 429 com Retry-After, mesmo para usuários inexistentes', async () => {
    const tentar = (u: string) =>
      amb
        .http()
        .post('/api/v1/auth/sign-in/username')
        .send({ usuario: u, senha: 'x'.repeat(12) });
    for (let i = 0; i < 4; i++) await tentar(`fantasma${i}`).expect(401);
    const res = await tentar('fantasma9').expect(429);
    expect(res.body.erro.codigo).toBe('LIMITE_DE_TENTATIVAS');
    expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
  });
});
