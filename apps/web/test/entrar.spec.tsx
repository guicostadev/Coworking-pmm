import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const trocar = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: trocar, push: trocar }) }));

import Entrar from '../app/entrar/page';

function respostaApi(status: number, corpo: unknown) {
  return vi.fn().mockResolvedValue({ ok: status < 400, status, json: async () => corpo });
}

describe('tela de entrada', () => {
  beforeEach(() => trocar.mockReset());
  afterEach(() => vi.unstubAllGlobals());

  it('tem campos rotulados e um único título', () => {
    render(<Entrar />);
    expect(screen.getByRole('heading', { level: 1, name: 'Entrar' })).toBeInTheDocument();
    expect(screen.getByLabelText('Usuário')).toHaveAttribute('autocomplete', 'username');
    expect(screen.getByLabelText('Senha')).toHaveAttribute('type', 'password');
  });

  it('vai ao painel quando a entrada é aceita', async () => {
    vi.stubGlobal('fetch', respostaApi(200, { deveTrocarSenha: false }));
    render(<Entrar />);
    await userEvent.type(screen.getByLabelText('Usuário'), 'ana');
    await userEvent.type(screen.getByLabelText('Senha'), 'homologacao-2026!');
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    await waitFor(() => expect(trocar).toHaveBeenCalledWith('/painel'));
  });

  it('manda trocar a senha quando ela é provisória', async () => {
    vi.stubGlobal('fetch', respostaApi(200, { deveTrocarSenha: true }));
    render(<Entrar />);
    await userEvent.type(screen.getByLabelText('Usuário'), 'ana');
    await userEvent.type(screen.getByLabelText('Senha'), 'provisoria-123');
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    await waitFor(() => expect(trocar).toHaveBeenCalledWith('/trocar-senha'));
  });

  it('mostra o erro da API num alerta, sem limpar o usuário e sem repetir a senha', async () => {
    vi.stubGlobal(
      'fetch',
      respostaApi(401, {
        erro: { codigo: 'CREDENCIAIS_INVALIDAS', mensagem: 'Usuário ou senha incorretos.' },
      }),
    );
    render(<Entrar />);
    await userEvent.type(screen.getByLabelText('Usuário'), 'ana');
    await userEvent.type(screen.getByLabelText('Senha'), 'errada-errada');
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Usuário ou senha incorretos.');
    expect(screen.getByLabelText('Usuário')).toHaveValue('ana');
    expect(screen.getByLabelText('Senha')).toHaveValue('');
  });
});
