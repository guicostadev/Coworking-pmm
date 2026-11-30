import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const ir = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: ir, push: ir }),
  useParams: () => ({ id: 'a1' }),
}));
vi.mock('next/link', () => ({
  default: ({ href, children, ...r }: { href: string; children: ReactNode }) => (
    <a href={href} {...r}>
      {children}
    </a>
  ),
}));

import AVencer from '../app/(painel)/autorizacoes/a-vencer/page';
import Detalhe from '../app/(painel)/autorizacoes/[id]/page';
import type { Eu } from '../src/api-cliente/auth';
import { ProvedorDeEu } from '../src/painel/EuContexto';

const comEu = (permissoes: Eu['permissoes'], ui: ReactNode) =>
  render(
    <ProvedorDeEu
      value={{
        id: '1',
        nome: 'X',
        usuario: 'x',
        email: 'x@x',
        deveTrocarSenha: false,
        perfis: [],
        permissoes,
      }}
    >
      {ui}
    </ProvedorDeEu>,
  );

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

const autorizacao = {
  id: 'a1',
  titular: { pessoaId: 'p1', organizacaoId: null },
  titularTipo: 'PESSOA',
  titularNome: 'Maria',
  vinculoRotulo: 'Edital 01/2026 — Residente 3x',
  modalidadesDoEdital: [
    { id: 'm1', nome: 'Residente 3x' },
    { id: 'm2', nome: 'Residente 5x' },
  ],
  inicio: '2026-03-10',
  fim: '2026-12-20',
  encerradaEm: null,
  indicacoes: [
    {
      id: 'i1',
      autorizacaoId: 'a1',
      pessoaId: 'p1',
      pessoaNome: 'Maria',
      situacaoBase: 'APROVADA',
      motivoRecusa: null,
      retiradaEm: null,
      ocupaVaga: true,
    },
  ],
};

describe('vigência e mudanças (US4)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    ir.mockReset();
  });

  it('a vencer: lista com dias restantes e pede o prazo escolhido', async () => {
    const chamadas = api({
      'GET /autorizacoes/a-vencer': {
        corpo: [
          {
            autorizacaoId: 'a1',
            titular: { tipo: 'PESSOA', nome: 'Maria' },
            edital: '01/2026',
            vinculo: 'Residente 3x',
            inicio: '2026-03-10',
            fim: '2026-12-20',
            diasRestantes: 21,
            pessoasAprovadas: 1,
          },
        ],
      },
    });
    comEu(['aprovar_mudanca_autorizacao'], <AVencer />);
    expect(await screen.findByRole('link', { name: 'Maria' })).toHaveAttribute(
      'href',
      '/autorizacoes/a1',
    );
    expect(screen.getByText('21 dias')).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('Prazo'), '60');
    await waitFor(() => expect(chamadas.some((c) => c.url.includes('dias=60'))).toBe(true));
  });

  it('ficha: só quem aprova mudanças vê as ações', async () => {
    api({ 'GET /autorizacoes/a1': { corpo: autorizacao } });
    comEu(['consultar_situacao'], <Detalhe />);
    await screen.findByRole('heading', { level: 1, name: 'Autorização de Maria' });
    expect(screen.queryByRole('form', { name: 'Renovar autorização' })).not.toBeInTheDocument();
  });

  it('ficha: revisa a modalidade e mostra o erro da renovação bloqueada', async () => {
    const chamadas = api({
      'GET /autorizacoes/a1': { corpo: autorizacao },
      'POST /autorizacoes/a1/revisao-modalidade': { corpo: {} },
      'POST /autorizacoes/a1/renovacao': {
        status: 422,
        corpo: {
          erro: {
            codigo: 'EDITAL_EXIGE_PJ',
            mensagem: 'O edital exige uma organização titular na renovação.',
          },
        },
      },
    });
    comEu(['consultar_situacao', 'aprovar_mudanca_autorizacao'], <Detalhe />);
    await userEvent.selectOptions(await screen.findByLabelText('Nova modalidade'), 'm2');
    await userEvent.type(screen.getByLabelText('Vale a partir de'), '2026-12-01');
    await userEvent.type(screen.getByLabelText('Motivo da revisão'), 'Mais dias na semana');
    await userEvent.click(screen.getByRole('button', { name: 'Registrar revisão' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Revisão de modalidade registrada');
    expect(JSON.parse(chamadas.find((c) => c.url.endsWith('revisao-modalidade'))!.corpo!)).toEqual({
      modalidadeNovaId: 'm2',
      efeitoEm: '2026-12-01',
      motivo: 'Mais dias na semana',
    });

    await userEvent.type(screen.getByLabelText('Novo fim'), '2027-06-30');
    await userEvent.click(screen.getByRole('button', { name: 'Renovar autorização' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('exige uma organização titular');
    expect(ir).not.toHaveBeenCalled();
  });
});
