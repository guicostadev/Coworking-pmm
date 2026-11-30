import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { vi } from 'vitest';
import type { Eu } from '../src/api-cliente/auth';
import { ProvedorDeEu } from '../src/painel/EuContexto';

/** Quem está no painel nos testes de tela; `permissoes` decide o que a tela oferece. */
export const eu = (permissoes: Eu['permissoes']): Eu => ({
  id: '1',
  nome: 'Ana',
  usuario: 'ana',
  email: 'a@x',
  deveTrocarSenha: false,
  perfis: ['Administrador'],
  permissoes,
});

export const comEu = (permissoes: Eu['permissoes'], ui: ReactNode) =>
  render(<ProvedorDeEu value={eu(permissoes)}>{ui}</ProvedorDeEu>);

export interface Chamada {
  url: string;
  metodo: string;
  corpo?: string;
}

/** Troca o `fetch` por respostas fixas, indexadas por `"METODO /rota"`; devolve as chamadas feitas. */
export function api(rotas: Record<string, { status?: number; corpo?: unknown }>) {
  const chamadas: Chamada[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const metodo = init?.method ?? 'GET';
      chamadas.push({ url, metodo, corpo: init?.body as string | undefined });
      const r = rotas[`${metodo} ${url.replace('/api/v1', '').split('?')[0]}`] ?? { status: 404 };
      const status = r.status ?? 200;
      return { ok: status < 400, status, json: async () => r.corpo };
    }),
  );
  return chamadas;
}

export const lista = <T,>(itens: T[]) => ({ corpo: { itens, total: itens.length, pagina: 1 } });

/** Mensagem que o formulário deixou para a listagem mostrar (ver `src/ui/aviso.ts`). */
export const avisoGuardado = () => sessionStorage.getItem('coworking:aviso');
