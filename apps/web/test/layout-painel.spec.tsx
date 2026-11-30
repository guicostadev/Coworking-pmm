import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const trocar = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: trocar, push: trocar }),
  usePathname: () => '/painel',
}));

import LayoutDoPainel from '../app/(painel)/layout';

const eu = {
  id: '1',
  nome: 'Ana',
  usuario: 'ana',
  email: 'ana@x',
  deveTrocarSenha: false,
  perfis: ['Administrador'],
  permissoes: ['consultar_situacao'],
};

function mockEu(status: number, corpo: unknown) {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({ ok: status < 400, status, json: async () => corpo }),
  );
}

describe('moldura do painel', () => {
  beforeEach(() => trocar.mockReset());
  afterEach(() => vi.unstubAllGlobals());

  it('sem sessão, volta para a tela de entrada', async () => {
    mockEu(401, { erro: { codigo: 'NAO_AUTENTICADO', mensagem: 'É preciso entrar.' } });
    render(<LayoutDoPainel>conteúdo</LayoutDoPainel>);
    await waitFor(() => expect(trocar).toHaveBeenCalledWith('/entrar'));
    expect(screen.queryByText('conteúdo')).not.toBeInTheDocument();
  });

  it('com senha provisória, leva para a troca e não mostra o painel', async () => {
    mockEu(200, { ...eu, deveTrocarSenha: true });
    render(<LayoutDoPainel>conteúdo</LayoutDoPainel>);
    await waitFor(() => expect(trocar).toHaveBeenCalledWith('/trocar-senha'));
    expect(screen.queryByText('conteúdo')).not.toBeInTheDocument();
  });

  it('com sessão válida, mostra nome, perfil, menu e o conteúdo', async () => {
    mockEu(200, eu);
    render(<LayoutDoPainel>conteúdo</LayoutDoPainel>);
    expect(await screen.findByText('conteúdo')).toBeInTheDocument();
    expect(screen.getByText('Ana')).toBeInTheDocument();
    expect(screen.getByText('Administrador')).toBeInTheDocument();
    expect(screen.getByText('Operação')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Menu principal' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Início' })).toBeInTheDocument();
  });
});
