import type { Permissao } from '@coworking/contratos';
import { chamarApi } from './index';

export interface Eu {
  id: string;
  nome: string;
  usuario: string | null;
  email: string;
  deveTrocarSenha: boolean;
  perfis: string[];
  permissoes: Permissao[];
}

export const entrar = (usuario: string, senha: string) =>
  chamarApi<{ deveTrocarSenha: boolean }>('/auth/sign-in/username', {
    method: 'POST',
    body: JSON.stringify({ usuario, senha }),
  });

export const trocarSenha = (senhaAtual: string, novaSenha: string) =>
  chamarApi<{ ok: true }>('/auth/change-password', {
    method: 'POST',
    body: JSON.stringify({ senhaAtual, novaSenha }),
  });

export const sair = () => chamarApi<unknown>('/auth/sign-out', { method: 'POST', body: '{}' });

export const quemSou = () => chamarApi<Eu>('/eu');
