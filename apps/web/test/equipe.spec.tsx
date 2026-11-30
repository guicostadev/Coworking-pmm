import { render, screen, waitFor } from '@testing-library/react';
import { avisoGuardado, comEu } from './ajuda';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const ir = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: ir, push: ir }),
  useParams: () => ({ id: 's1' }),
}));
vi.mock('next/link', () => ({
  default: ({ href, children, ...r }: { href: string; children: ReactNode }) => (
    <a href={href} {...r}>
      {children}
    </a>
  ),
}));

import Auditoria from '../app/(painel)/auditoria/page';
import Equipe from '../app/(painel)/equipe/page';
import EditarServidor from '../app/(painel)/equipe/[id]/editar/page';
import NovoServidor from '../app/(painel)/equipe/novo/page';
import NovoPerfil from '../app/(painel)/equipe/perfis/novo/page';
import Perfis from '../app/(painel)/equipe/perfis/page';

function api(rotas: Record<string, { status?: number; corpo?: unknown }>) {
  const chamadas: { url: string; metodo: string; corpo?: string }[] = [];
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

const perfis = [
  { id: 'pf1', nome: 'Administrador', sistema: true, permissoes: ['gerir_perfis'] },
  { id: 'pf2', nome: 'Atendimento', sistema: true, permissoes: ['cadastrar_pessoas'] },
];
const ana = {
  id: 's1',
  usuario: 'ana',
  nome: 'Ana',
  email: 'ana@x',
  ativo: true,
  deveTrocarSenha: false,
  desativadoEm: null,
  perfis: [{ id: 'pf1', nome: 'Administrador' }],
};

describe('equipe, perfis e auditoria', () => {
  beforeEach(() => sessionStorage.clear());
  afterEach(() => {
    vi.unstubAllGlobals();
    ir.mockReset();
  });

  it('cria servidor com ao menos um perfil', async () => {
    const chamadas = api({ 'GET /perfis': { corpo: perfis }, 'POST /servidores': { corpo: ana } });
    render(<NovoServidor />);
    await userEvent.type(screen.getByLabelText('Usuário'), 'joana');
    await userEvent.type(screen.getByLabelText('Nome completo'), 'Joana Souza');
    await userEvent.type(screen.getByLabelText('E-mail'), 'joana@example.com');
    await userEvent.click(screen.getByRole('button', { name: 'Criar servidor' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Escolha ao menos um perfil');
    await userEvent.click(await screen.findByLabelText('Atendimento'));
    await userEvent.click(screen.getByRole('button', { name: 'Criar servidor' }));
    await waitFor(() => expect(ir).toHaveBeenCalledWith('/equipe'));
    expect(JSON.parse(chamadas.find((c) => c.metodo === 'POST')!.corpo!)).toMatchObject({
      usuario: 'joana',
      perfis: ['pf2'],
    });
  });

  it('lista a equipe com filtro, botão de cadastro e link para os perfis', async () => {
    api({ 'GET /servidores': { corpo: [ana] }, 'GET /perfis': { corpo: perfis } });
    comEu(['gerir_servidores'], <Equipe />);
    expect(await screen.findByText('Ana')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Novo servidor' })).toHaveAttribute(
      'href',
      '/equipe/novo',
    );
    expect(screen.getByRole('link', { name: 'Alterar perfis de Ana' })).toHaveAttribute(
      'href',
      '/equipe/s1/editar',
    );
    await userEvent.type(screen.getByLabelText('Nome, usuário ou e-mail'), 'zzz');
    await userEvent.click(screen.getByRole('button', { name: 'Filtrar' }));
    expect(await screen.findByText('Nenhum servidor encontrado')).toBeInTheDocument();
  });

  it('editar servidor: mostra o bloqueio do último administrador ao trocar os perfis', async () => {
    api({
      'GET /servidores': { corpo: [ana] },
      'GET /perfis': { corpo: perfis },
      'PATCH /servidores/s1/perfis': {
        status: 409,
        corpo: {
          erro: {
            codigo: 'ULTIMO_ADMINISTRADOR',
            mensagem: 'O sistema precisa de ao menos um Administrador ativo.',
          },
        },
      },
    });
    comEu(['gerir_servidores'], <EditarServidor />);
    await userEvent.click(await screen.findByLabelText('Administrador'));
    await userEvent.click(screen.getByLabelText('Atendimento'));
    await userEvent.click(screen.getByRole('button', { name: 'Salvar perfis' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('ao menos um Administrador');
    expect(ir).not.toHaveBeenCalled();
  });

  it('novo perfil: cria pela matriz de permissões e volta para a lista', async () => {
    const chamadas = api({
      'POST /perfis': {
        corpo: { id: 'pf3', nome: 'Auditoria', sistema: false, permissoes: ['ver_log_auditoria'] },
      },
    });
    comEu(['gerir_perfis'], <NovoPerfil />);
    await userEvent.type(await screen.findByLabelText('Nome do perfil'), 'Auditoria');
    await userEvent.click(screen.getByLabelText('Ver o log de auditoria'));
    await userEvent.click(screen.getByRole('button', { name: 'Criar perfil' }));
    await waitFor(() => expect(ir).toHaveBeenCalledWith('/equipe/perfis'));
    expect(avisoGuardado()).toBe('Perfil criado.');
    expect(JSON.parse(chamadas.find((c) => c.metodo === 'POST')!.corpo!)).toEqual({
      nome: 'Auditoria',
      permissoes: ['ver_log_auditoria'],
    });
  });

  it('perfis: a lista tem o botão de cadastro e não traz o formulário', async () => {
    api({ 'GET /perfis': { corpo: perfis } });
    comEu(['gerir_perfis'], <Perfis />);
    expect(await screen.findByRole('link', { name: 'Novo perfil' })).toHaveAttribute(
      'href',
      '/equipe/perfis/novo',
    );
    expect(screen.queryByLabelText('Nome do perfil')).not.toBeInTheDocument();
  });

  it('auditoria: lista registros e envia o filtro', async () => {
    const chamadas = api({
      'GET /auditoria': {
        corpo: {
          total: 1,
          pagina: 1,
          itens: [
            {
              id: 'r1',
              ocorridoEm: '2026-11-30T12:00:00Z',
              servidor: { id: 's1', nome: 'Ana' },
              ator: 'servidor',
              acao: 'perfil.criar',
              entidade: 'perfil',
              entidadeId: 'pf3',
              antes: null,
              depois: { nome: 'Auditoria' },
            },
          ],
        },
      },
    });
    render(<Auditoria />);
    expect(await screen.findByText('perfil.criar')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/Entidade/), 'perfil');
    await waitFor(() => expect(chamadas.some((c) => c.url.includes('entidade=perfil'))).toBe(true));
  });
});
