import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({ useParams: () => ({ indicacaoId: 'i1' }) }));

import Aceite from '../app/(painel)/terminal/aceite/[indicacaoId]/page';

const doc = (n: string) => ({
  id: n,
  identificacao: n,
  versao: '1',
  vigenteDesde: '2026-01-01',
  link: 'https://x/' + n,
});
const inicio = {
  indicacaoId: 'i1',
  regimento: doc('Regimento'),
  termo: doc('Termo'),
  textoHash: 'h'.repeat(64),
  expiraEm: '2026-11-29T10:00:00Z',
};

function api(rotas: Record<string, { status?: number; corpo?: unknown }>) {
  const chamadas: { url: string; corpo?: string }[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      chamadas.push({ url, corpo: init?.body as string | undefined });
      const r = rotas[`${init?.method ?? 'GET'} ${url.replace('/api/v1', '')}`] ?? { status: 404 };
      const status = r.status ?? 200;
      return { ok: status < 400, status, json: async () => r.corpo };
    }),
  );
  return chamadas;
}

describe('terminal de aceite', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('começa, exige a leitura e confirma com o código e o hash', async () => {
    const chamadas = api({
      'POST /indicacoes/i1/aceite-terminal/inicio': { corpo: inicio },
      'POST /indicacoes/i1/aceite-terminal/confirmacao': {
        corpo: { id: 'a1', situacao: 'VALIDO' },
      },
    });
    render(<Aceite />);
    await userEvent.click(screen.getByRole('button', { name: /Começar/ }));
    const confirmar = await screen.findByRole('button', { name: 'Confirmar aceite' });
    expect(confirmar).toBeDisabled();
    await userEvent.click(screen.getByLabelText(/Li e concordo/));
    await userEvent.type(screen.getByLabelText('Código de 6 dígitos'), '123456');
    await userEvent.click(confirmar);
    expect(await screen.findByRole('status')).toHaveTextContent('Aceite registrado');
    expect(JSON.parse(chamadas[1]!.corpo!)).toEqual({
      codigo: '123456',
      textoHash: 'h'.repeat(64),
    });
  });

  it('mostra o erro da API quando o código está errado', async () => {
    api({
      'POST /indicacoes/i1/aceite-terminal/inicio': { corpo: inicio },
      'POST /indicacoes/i1/aceite-terminal/confirmacao': {
        status: 422,
        corpo: { erro: { codigo: 'CODIGO_INVALIDO', mensagem: 'Código inválido.' } },
      },
    });
    render(<Aceite />);
    await userEvent.click(screen.getByRole('button', { name: /Começar/ }));
    await userEvent.click(await screen.findByLabelText(/Li e concordo/));
    await userEvent.type(screen.getByLabelText('Código de 6 dígitos'), '000000');
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar aceite' }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Código inválido'));
  });
});
