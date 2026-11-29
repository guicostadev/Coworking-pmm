import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { CanalEmail } from '../../src/comum/notificacoes/canal-email.js';
import { iniciarAmbiente, SENHA_PADRAO, type Ambiente } from '../suporte/ambiente.js';

/** US6 — recuperação de senha pelo próprio servidor, por link no e-mail (FR-033/FR-035). */
describe('redefinição de senha por link (US6)', () => {
  let amb: Ambiente;
  let canal: CanalEmail;
  beforeAll(async () => {
    amb = await iniciarAmbiente();
    canal = amb.app.get(CanalEmail);
  });
  afterAll(async () => amb.fechar());
  beforeEach(async () => {
    await amb.limpar();
    await amb.semearPerfis();
    canal.enviadas.length = 0;
  });

  const pedir = (email: string) =>
    amb.http().post('/api/v1/auth/request-password-reset').send({ email });
  async function pedirEPegarToken(email: string): Promise<string> {
    canal.enviadas.length = 0;
    await pedir(email).expect(200);
    await vi.waitFor(() => expect(canal.enviadas).toHaveLength(1));
    const token = /token=([^&\s]+)/.exec(canal.enviadas[0]!.texto)?.[1];
    expect(token).toBeTruthy();
    return token!;
  }
  const redefinir = (token: string, novaSenha: string) =>
    amb.http().post('/api/v1/auth/reset-password').send({ token, newPassword: novaSenha });
  const entrar = (usuario: string, senha: string) =>
    amb
      .http()
      .post('/api/v1/auth/sign-in/username')
      .set('X-Coworking-CSRF', '1')
      .send({ usuario, senha });

  it('o e-mail leva um link para a tela de redefinição da própria aplicação', async () => {
    await amb.criarServidor({ usuario: 'ana' });
    await pedirEPegarToken('ana@teste.local');
    expect(canal.enviadas[0]!.texto).toContain('http://localhost/redefinir-senha?token=');
  });

  it('com o link válido a senha nova passa a valer e a antiga deixa de valer', async () => {
    await amb.criarServidor({ usuario: 'ana' });
    const token = await pedirEPegarToken('ana@teste.local');
    await redefinir(token, 'uma-senha-nova-bem-longa').expect(200);
    expect((await entrar('ana', 'uma-senha-nova-bem-longa')).status).toBe(200);
    expect((await entrar('ana', SENHA_PADRAO)).status).not.toBe(200);
  });

  it('o link vale uma única vez', async () => {
    await amb.criarServidor({ usuario: 'ana' });
    const token = await pedirEPegarToken('ana@teste.local');
    await redefinir(token, 'uma-senha-nova-bem-longa').expect(200);
    const segunda = await redefinir(token, 'outra-senha-nova-bem-longa');
    expect(segunda.status).toBe(400);
    expect((await entrar('ana', 'uma-senha-nova-bem-longa')).status).toBe(200);
  });

  it('o link expira', async () => {
    await amb.criarServidor({ usuario: 'ana' });
    const token = await pedirEPegarToken('ana@teste.local');
    await amb.prisma.verificacao.updateMany({
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });
    expect((await redefinir(token, 'uma-senha-nova-bem-longa')).status).toBe(400);
    expect((await entrar('ana', SENHA_PADRAO)).status).toBe(200);
  });

  it('recusa senha fraca e mantém o link utilizável', async () => {
    await amb.criarServidor({ usuario: 'ana' });
    const token = await pedirEPegarToken('ana@teste.local');
    expect((await redefinir(token, 'curta')).status).toBe(400);
    await redefinir(token, 'uma-senha-nova-bem-longa').expect(200);
  });

  it('recusa um token inventado', async () => {
    await amb.criarServidor({ usuario: 'ana' });
    expect((await redefinir('token-inventado', 'uma-senha-nova-bem-longa')).status).toBe(400);
  });

  it('encerra as sessões abertas antes da redefinição', async () => {
    await amb.criarServidor({ usuario: 'ana' });
    const sessao = await amb.entrar('ana');
    await sessao.get('/api/v1/eu').expect(200);
    const token = await pedirEPegarToken('ana@teste.local');
    await redefinir(token, 'uma-senha-nova-bem-longa').expect(200);
    await sessao.get('/api/v1/eu').expect(401);
  });

  it('destrava a conta bloqueada por tentativas e tira a obrigação de trocar a provisória', async () => {
    const { id } = await amb.criarServidor({ usuario: 'ana', deveTrocarSenha: true });
    await amb.prisma.servidor.update({
      where: { id },
      data: { tentativasFalhas: 3, bloqueadoAte: new Date(Date.now() + 10 * 60_000) },
    });
    const token = await pedirEPegarToken('ana@teste.local');
    await redefinir(token, 'uma-senha-nova-bem-longa').expect(200);
    const s = await amb.prisma.servidor.findUniqueOrThrow({ where: { id } });
    expect(s).toMatchObject({ bloqueadoAte: null, tentativasFalhas: 0, deveTrocarSenha: false });
    const r = await entrar('ana', 'uma-senha-nova-bem-longa');
    expect(r.status).toBe(200);
    expect(r.body.deveTrocarSenha).toBe(false);
  });

  it('servidor desativado não recebe o link', async () => {
    const { id } = await amb.criarServidor({ usuario: 'ana' });
    await amb.prisma.servidor.update({ where: { id }, data: { ativo: false } });
    canal.enviadas.length = 0;
    await pedir('ana@teste.local').expect(200);
    await new Promise((r) => setTimeout(r, 200));
    expect(canal.enviadas).toHaveLength(0);
  });
});
