import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { username } from 'better-auth/plugins';
import { ambienteAtual } from '../../comum/config/ambiente.js';
import { novoId } from '../../comum/ids.js';
import type { PrismaService } from '../../comum/prisma/prisma.service.js';
import { dialetoDaUrl } from '../../comum/prisma/adaptador.js';

export const BASE_AUTH = '/api/v1/auth';
export const SESSAO_INATIVIDADE_SEGUNDOS = 8 * 60 * 60;

export interface OpcoesAuth {
  /** Chama o envio do link de redefinição de senha (e-mail do servidor). */
  enviarRedefinicao?: (dados: {
    userId: string;
    email: string;
    nome: string;
    token: string;
  }) => Promise<void>;
  /** Roda depois que a senha foi redefinida pelo link (destrava a conta, tira a troca obrigatória). */
  aoRedefinir?: (userId: string) => Promise<void>;
}

/**
 * Better Auth (research R7): usuário e senha do próprio sistema, sem LDAP, sem cadastro aberto,
 * sessão no banco que expira por inatividade. Hash de senha e cookie ficam por conta da biblioteca;
 * bloqueio por tentativas, senha provisória e desativação ficam no `LoginController`.
 */
export function criarAuth(prisma: PrismaService, opcoes: OpcoesAuth = {}) {
  const baseURL = process.env.APP_URL ?? 'http://localhost:8080';
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error('AUTH_SECRET deve ter ao menos 32 caracteres');
  const dialeto = dialetoDaUrl(process.env.DATABASE_URL ?? '');

  return betterAuth({
    baseURL,
    basePath: BASE_AUTH,
    secret,
    trustedOrigins: [baseURL],
    database: prismaAdapter(prisma, { provider: dialeto === 'mysql' ? 'mysql' : 'postgresql' }),
    user: { modelName: 'servidor' },
    session: {
      modelName: 'sessao',
      expiresIn: SESSAO_INATIVIDADE_SEGUNDOS,
      updateAge: 5 * 60, // renova a cada 5 min de uso: vence só após 8 h parado
    },
    account: { modelName: 'conta' },
    verification: { modelName: 'verificacao' },
    emailAndPassword: {
      enabled: true,
      disableSignUp: true, // contas só pelo administrador (FR-035)
      minPasswordLength: 12,
      maxPasswordLength: 128,
      revokeSessionsOnPasswordReset: true,
      resetPasswordTokenExpiresIn: 60 * 60, // o link vale 1 hora e uma única vez
      sendResetPassword: async ({ user, token }) => {
        if (!opcoes.enviarRedefinicao) throw new Error('Envio de e-mail não configurado');
        await opcoes.enviarRedefinicao({
          userId: user.id,
          email: user.email,
          nome: user.name,
          token,
        });
      },
      onPasswordReset: async ({ user }) => {
        await opcoes.aoRedefinir?.(user.id);
      },
    },
    plugins: [username({ minUsernameLength: 3, maxUsernameLength: 60 })],
    advanced: {
      database: { generateId: () => novoId() },
      useSecureCookies: ambienteAtual() === 'producao',
      defaultCookieAttributes: { httpOnly: true, sameSite: 'lax' },
    },
    rateLimit: { enabled: false }, // limite de tentativas é feito pelo bloqueio da conta e pelo proxy
  });
}

export type Auth = ReturnType<typeof criarAuth>;
