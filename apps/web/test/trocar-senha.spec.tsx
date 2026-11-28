import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const trocar = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: trocar, push: trocar }) }));

import TrocarSenha from '../app/trocar-senha/page';

describe('tela de troca de senha', () => {
  beforeEach(() => trocar.mockReset());
  afterEach(() => vi.unstubAllGlobals());

  it('recusa nova senha curta antes de chamar a API', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    render(<TrocarSenha />);
    await userEvent.type(screen.getByLabelText('Senha atual'), 'provisoria-123');
    await userEvent.type(screen.getByLabelText('Nova senha'), 'curta');
    await userEvent.type(screen.getByLabelText('Repita a nova senha'), 'curta');
    await userEvent.click(screen.getByRole('button', { name: 'Trocar senha' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('ao menos 12 caracteres');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('recusa confirmação diferente', async () => {
    vi.stubGlobal('fetch', vi.fn());
    render(<TrocarSenha />);
    await userEvent.type(screen.getByLabelText('Senha atual'), 'provisoria-123');
    await userEvent.type(screen.getByLabelText('Nova senha'), 'uma-senha-bem-longa-1');
    await userEvent.type(screen.getByLabelText('Repita a nova senha'), 'outra-senha-bem-longa');
    await userEvent.click(screen.getByRole('button', { name: 'Trocar senha' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('não conferem');
  });

  it('troca a senha e segue para o painel', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({ ok: true }) }),
    );
    render(<TrocarSenha />);
    await userEvent.type(screen.getByLabelText('Senha atual'), 'provisoria-123');
    await userEvent.type(screen.getByLabelText('Nova senha'), 'uma-senha-bem-longa-1');
    await userEvent.type(screen.getByLabelText('Repita a nova senha'), 'uma-senha-bem-longa-1');
    await userEvent.click(screen.getByRole('button', { name: 'Trocar senha' }));
    await waitFor(() => expect(trocar).toHaveBeenCalledWith('/painel'));
  });
});
