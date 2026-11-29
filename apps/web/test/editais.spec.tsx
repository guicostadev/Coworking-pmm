import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

const ir = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: ir, push: ir }),
  useParams: () => ({ id: 'ed1' }),
  redirect: vi.fn(),
}));
vi.mock('next/link', () => ({
  default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...r}>
      {children}
    </a>
  ),
}));

import Acoes from '../app/(painel)/editais/acoes/page';
import Documentos from '../app/(painel)/editais/documentos/page';
import DetalheDoEdital from '../app/(painel)/editais/lista/[id]/page';
import ListaDeEditais from '../app/(painel)/editais/lista/page';
import Programas from '../app/(painel)/editais/programas/page';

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

const lista = <T,>(itens: T[]) => ({ corpo: { itens, total: itens.length, pagina: 1 } });
const programa = {
  id: '11111111-1111-4111-8111-111111111111',
  nome: 'Impulso',
  descricao: null,
  ativo: true,
};
const edital = {
  id: 'ed1',
  programaId: '11111111-1111-4111-8111-111111111111',
  numero: '01',
  ano: 2026,
  link: null,
  vigenciaInicio: '2026-01-01',
  vigenciaFim: '2026-12-31',
  vagasTotal: 40,
  vigenciaPadraoMeses: 6,
  permiteRenovacao: true,
  exigePjRenovacaoPf: false,
  idadeMinima: 0,
  aceitaMenores: false,
  modalidades: [
    {
      id: 'm1',
      nome: 'Residente 3x',
      frequenciaMinDias: 3,
      cargaHorariaSemanalMin: 1200,
      turnos: ['Manhã'],
      vagas: 20,
    },
  ],
};
const funcionamento = {
  corpo: {
    data: '2026-11-30',
    vigenteDesde: '2026-01-01',
    turnos: [{ diaSemana: 1, nome: 'Manhã', inicio: '08:00', fim: '12:00', exigeReserva: false }],
    excecoes: [],
    feriado: null,
  },
};

describe('telas de editais', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    ir.mockReset();
  });

  it('lista os editais com o nome do programa e o link para o detalhe', async () => {
    api({ 'GET /editais': lista([edital]), 'GET /programas': lista([programa]) });
    render(<ListaDeEditais />);
    const link = await screen.findByRole('link', { name: '01/2026' });
    expect(link).toHaveAttribute('href', '/editais/lista/ed1');
    expect(screen.getAllByText('Impulso').length).toBeGreaterThan(0);
  });

  it('cria edital e vai ao detalhe; mostra erro da API no alerta', async () => {
    api({
      'GET /editais': lista([]),
      'GET /programas': lista([programa]),
      'POST /editais': {
        status: 409,
        corpo: {
          erro: {
            codigo: 'EDITAL_DUPLICADO',
            mensagem: 'Já existe um edital com este número e ano.',
          },
        },
      },
    });
    render(<ListaDeEditais />);
    await userEvent.selectOptions(
      await screen.findByLabelText('Programa'),
      '11111111-1111-4111-8111-111111111111',
    );
    await userEvent.type(screen.getByLabelText('Número'), '01');
    await userEvent.type(screen.getByLabelText('Vigência: início'), '2026-01-01');
    await userEvent.type(screen.getByLabelText('Vigência: fim'), '2026-12-31');
    await userEvent.type(screen.getByLabelText('Vagas do edital'), '40');
    await userEvent.click(screen.getByRole('button', { name: 'Criar edital' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Já existe um edital');
    expect(ir).not.toHaveBeenCalled();
  });

  it('detalhe: mostra modalidades e cria uma nova convertendo horas em minutos', async () => {
    const chamadas = api({
      'GET /editais/ed1': { corpo: edital },
      'GET /programas': lista([programa]),
      'GET /funcionamento': funcionamento,
      'POST /editais/ed1/modalidades': { corpo: {} },
    });
    render(<DetalheDoEdital />);
    expect(await screen.findByRole('heading', { name: 'Edital 01/2026' })).toBeInTheDocument();
    expect(screen.getByText(/20 vaga\(s\)/)).toBeInTheDocument();
    const form = screen.getByRole('form', { name: 'Modalidade nova' });
    await userEvent.type(within(form).getByLabelText('Nome da modalidade'), 'Residente 5x');
    await userEvent.type(within(form).getByLabelText('Carga horária semanal (horas)'), '20');
    await userEvent.type(within(form).getByLabelText('Vagas da modalidade'), '10');
    await userEvent.click(within(form).getByRole('checkbox', { name: 'Manhã' }));
    await userEvent.click(within(form).getByRole('button', { name: 'Adicionar modalidade' }));
    await waitFor(() => {
      const post = chamadas.find((c) => c.metodo === 'POST');
      expect(JSON.parse(post!.corpo!)).toMatchObject({
        nome: 'Residente 5x',
        cargaHorariaSemanalMin: 1200,
        turnos: ['Manhã'],
        vagas: 10,
      });
    });
  });

  it('programas: alterna a situação mantendo nome e descrição', async () => {
    const chamadas = api({
      'GET /programas': lista([programa]),
      'PUT /programas/11111111-1111-4111-8111-111111111111': { corpo: {} },
    });
    render(<Programas />);
    await userEvent.click(await screen.findByRole('button', { name: 'Desativar Impulso' }));
    await waitFor(() => {
      const put = chamadas.find((c) => c.metodo === 'PUT');
      expect(JSON.parse(put!.corpo!)).toEqual({ nome: 'Impulso', descricao: null, ativo: false });
    });
  });

  it('ações: só oferece instituições e turnos do funcionamento', async () => {
    api({
      'GET /acoes': lista([]),
      'GET /organizacoes': lista([
        { id: 'o1', tipo: 'INSTITUICAO', razaoSocial: 'Escola Tech', nomeFantasia: null },
        { id: 'o2', tipo: 'STARTUP', razaoSocial: 'Startup X', nomeFantasia: null },
      ]),
      'GET /programas': lista([programa]),
      'GET /funcionamento': funcionamento,
    });
    render(<Acoes />);
    expect(await screen.findByRole('option', { name: 'Escola Tech' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Startup X' })).not.toBeInTheDocument();
    expect(
      await screen.findByRole('checkbox', { name: /Segunda-feira — Manhã/ }),
    ).toBeInTheDocument();
  });

  it('documentos: mostra o vigente e publica nova versão', async () => {
    const chamadas = api({
      'GET /documentos-normativos/vigentes': {
        corpo: {
          REGIMENTO: {
            id: 'd1',
            tipo: 'REGIMENTO',
            identificacao: 'Decreto nº 1846/2026',
            versao: '1',
            vigenteDesde: '2026-01-01',
            link: null,
            textoHash: 'x',
          },
          TERMO_AUTORIZACAO: null,
        },
      },
      'POST /documentos-normativos': { corpo: {} },
    });
    render(<Documentos />);
    expect(await screen.findByText(/Decreto nº 1846\/2026, versão 1/)).toBeInTheDocument();
    expect(screen.getByText(/nenhum em vigor/)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Identificação'), 'Decreto nº 2000/2027');
    await userEvent.type(screen.getByLabelText('Versão'), '2');
    await userEvent.type(screen.getByLabelText('Em vigor desde'), '2027-01-01');
    await userEvent.type(screen.getByLabelText('Texto integral'), 'Texto novo');
    await userEvent.click(screen.getByRole('button', { name: 'Publicar versão' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Nova versão publicada');
    expect(JSON.parse(chamadas.find((c) => c.metodo === 'POST')!.corpo!).tipo).toBe('REGIMENTO');
  });
});
