import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import Decisoes from '../app/(painel)/decisoes/page';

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

const pessoa = { id: 'p1', nome: 'Maria', cpfMascarado: '***.456.789-**', perfil: 'ESTUDANTE' };
const descredenciamento = {
  id: 'd1',
  tipo: 'DESCREDENCIAMENTO',
  indicacaoId: 'i1',
  autorizacaoId: 'a1',
  processoSei: '00001/2026',
  autoridade: 'Secretário',
  dataDecisao: '2026-11-02',
  fundamentacao: 'Uso indevido',
  efeitoInicio: null,
  suspensaoDias: null,
  intimacaoEm: '2026-11-02',
  prazoRecursoAte: '2026-11-17',
  recurso: null,
};

async function escolherMaria() {
  await userEvent.type(screen.getByLabelText(/Buscar pessoa/), 'maria');
  await userEvent.click(screen.getByRole('button', { name: 'Procurar pessoa' }));
  await userEvent.selectOptions(
    await screen.findByLabelText('Pessoa', { selector: 'select' }),
    'p1',
  );
}

describe('decisões administrativas', () => {
  afterEach(() => vi.unstubAllGlobals());

  const base = {
    'GET /pessoas': { corpo: { itens: [pessoa], total: 1, pagina: 1 } },
    'GET /pessoas/p1/situacao': {
      corpo: {
        pessoa,
        liberado: true,
        rotulo: 'Acesso liberado',
        autorizacaoId: 'a1',
        turnos: [],
        horarios: [],
        foto: null,
        aceiteAtualizar: false,
        modalidade: null,
        acao: null,
        vigencia: null,
      },
    },
    'GET /autorizacoes/a1': {
      corpo: {
        id: 'a1',
        indicacoes: [{ id: 'i1', pessoaId: 'p1', pessoaNome: 'Maria', situacaoBase: 'APROVADA' }],
      },
    },
  };

  it('registra uma suspensão com os dias e mostra o histórico', async () => {
    const chamadas = api({
      ...base,
      'GET /decisoes': { corpo: [] },
      'POST /decisoes': { corpo: { id: 'd9' } },
    });
    render(<Decisoes />);
    await escolherMaria();
    expect(await screen.findByText('Nenhuma decisão registrada.')).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('Tipo de decisão'), 'SUSPENSAO');
    await userEvent.type(screen.getByLabelText('Processo SEI'), '00002/2026');
    await userEvent.type(screen.getByLabelText('Autoridade'), 'Secretário');
    await userEvent.type(screen.getByLabelText('Data da decisão'), '2026-11-10');
    await userEvent.type(screen.getByLabelText('Fundamentação'), 'Descumprimento do regimento');
    await userEvent.type(screen.getByLabelText('Dias de suspensão'), '10');
    await userEvent.type(screen.getByLabelText('Início do efeito'), '2026-11-10');
    await userEvent.click(screen.getByRole('button', { name: 'Registrar decisão' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Suspensão registrada');
    const corpo = JSON.parse(chamadas.find((c) => c.metodo === 'POST')!.corpo!);
    expect(corpo).toMatchObject({
      tipo: 'SUSPENSAO',
      alvo: { indicacaoId: 'i1' },
      suspensaoDias: 10,
    });
  });

  it('descredenciamento: mostra o prazo e avisa recurso fora do prazo', async () => {
    api({
      ...base,
      'GET /decisoes': { corpo: [descredenciamento] },
      'POST /decisoes/d1/recurso': {
        status: 201,
        corpo: { aviso: 'Recurso protocolado fora do prazo de 10 dias úteis.' },
      },
    });
    render(<Decisoes />);
    await escolherMaria();
    expect(await screen.findByText('Recurso até 17/11/2026')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Registrar recurso' }));
    await userEvent.type(screen.getByLabelText('Processo SEI do recurso'), '00003/2026');
    await userEvent.type(screen.getByLabelText('Protocolado em'), '2026-12-01');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar recurso' }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('fora do prazo'));
  });
});
