import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn() }), redirect: vi.fn() }));
vi.mock('next/link', () => ({
  default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...r}>
      {children}
    </a>
  ),
}));

import Espacos from '../app/(painel)/coworking/espacos/page';
import Feriados from '../app/(painel)/coworking/feriados/page';
import Funcionamento from '../app/(painel)/coworking/funcionamento/page';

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

describe('telas de coworking', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('feriados: lista, mostra a data em português e remove (204)', async () => {
    const chamadas = api({
      'GET /feriados': {
        corpo: {
          itens: [{ id: 'f1', data: '2026-12-25', descricao: 'Natal', abrangencia: 'NACIONAL' }],
          total: 1,
          pagina: 1,
        },
      },
      'DELETE /feriados/f1': { status: 204 },
    });
    render(<Feriados />);
    expect(await screen.findByText('25/12/2026')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Remover o feriado Natal' }));
    await waitFor(() => expect(chamadas.some((c) => c.metodo === 'DELETE')).toBe(true));
  });

  it('feriados: mostra o erro da API num alerta', async () => {
    api({
      'GET /feriados': { corpo: { itens: [], total: 0, pagina: 1 } },
      'POST /feriados': {
        status: 409,
        corpo: { erro: { codigo: 'DATA_DUPLICADA', mensagem: 'Já existe um feriado nesta data.' } },
      },
    });
    render(<Feriados />);
    await userEvent.type(await screen.findByLabelText('Data'), '2026-12-25');
    await userEvent.type(screen.getByLabelText('Descrição'), 'Natal');
    await userEvent.click(screen.getByRole('button', { name: 'Adicionar feriado' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Já existe um feriado nesta data.');
  });

  it('espaços: cadastra e alterna a situação', async () => {
    const chamadas = api({
      'GET /espacos-trabalho': {
        corpo: {
          itens: [{ id: 'e1', nome: 'Mesa 1', capacidade: 1, ativo: true }],
          total: 1,
          pagina: 1,
        },
      },
      'PUT /espacos-trabalho/e1': { corpo: {} },
    });
    render(<Espacos />);
    expect(await screen.findByText('Mesa 1')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Desativar Mesa 1' }));
    await waitFor(() => {
      const put = chamadas.find((c) => c.metodo === 'PUT');
      expect(JSON.parse(put!.corpo!)).toEqual({ nome: 'Mesa 1', capacidade: 1, ativo: false });
    });
  });

  it('funcionamento: mostra o horário em vigor e envia a nova configuração', async () => {
    const chamadas = api({
      'GET /funcionamento': {
        corpo: {
          data: '2026-11-30',
          vigenteDesde: '2026-01-01',
          turnos: [
            { diaSemana: 1, nome: 'Manhã', inicio: '08:00', fim: '12:00', exigeReserva: false },
          ],
          excecoes: [],
          feriado: null,
        },
      },
      'POST /funcionamento': { corpo: { id: 'c1', vigenteDesde: '2027-01-01' } },
    });
    render(<Funcionamento />);
    expect(await screen.findByText('Segunda-feira')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Vale a partir de'), '2027-01-01');
    await userEvent.type(screen.getByLabelText('Nome do turno'), 'Manhã');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar horário' }));
    await waitFor(() => {
      const post = chamadas.find((c) => c.metodo === 'POST');
      expect(JSON.parse(post!.corpo!).vigenteDesde).toBe('2027-01-01');
    });
    expect(await screen.findByRole('status')).toHaveTextContent('01/01/2027');
  });
});
