import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api, avisoGuardado, comEu } from './ajuda';

const ir = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: ir, push: ir }),
  useParams: () => ({ pessoaId: 'p1', decisaoId: 'd1' }),
}));
vi.mock('next/link', () => ({
  default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...r}>
      {children}
    </a>
  ),
}));

import Decisoes from '../app/(painel)/decisoes/page';
import Historico from '../app/(painel)/decisoes/[pessoaId]/page';
import Recurso from '../app/(painel)/decisoes/[pessoaId]/[decisaoId]/recurso/page';
import NovaDecisao from '../app/(painel)/decisoes/[pessoaId]/nova/page';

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

const REGISTRAR = ['registrar_decisao', 'consultar_situacao'] as const;

describe('decisões administrativas', () => {
  beforeEach(() => sessionStorage.clear());
  afterEach(() => {
    vi.unstubAllGlobals();
    ir.mockReset();
  });

  const base = {
    'GET /pessoas': { corpo: { itens: [pessoa], total: 1, pagina: 1 } },
    'GET /pessoas/p1': { corpo: pessoa },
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

  it('busca: escolher a pessoa leva ao histórico dela', async () => {
    api(base);
    comEu([...REGISTRAR], <Decisoes />);
    await escolherMaria();
    await waitFor(() => expect(ir).toHaveBeenCalledWith('/decisoes/p1'));
  });

  it('histórico: mostra o botão de registrar, sem formulário na tela', async () => {
    api({ ...base, 'GET /decisoes': { corpo: [] } });
    comEu([...REGISTRAR], <Historico />);
    expect(await screen.findByText('Nenhuma decisão registrada.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Registrar decisão' })).toHaveAttribute(
      'href',
      '/decisoes/p1/nova',
    );
    expect(screen.queryByLabelText('Tipo de decisão')).not.toBeInTheDocument();
  });

  it('nova decisão: registra a suspensão com os dias e volta ao histórico', async () => {
    const chamadas = api({
      ...base,
      'GET /decisoes': { corpo: [] },
      'POST /decisoes': { corpo: { id: 'd9' } },
    });
    comEu([...REGISTRAR], <NovaDecisao />);
    await userEvent.selectOptions(await screen.findByLabelText('Tipo de decisão'), 'SUSPENSAO');
    await userEvent.type(screen.getByLabelText('Processo SEI'), '00002/2026');
    await userEvent.type(screen.getByLabelText('Autoridade'), 'Secretário');
    await userEvent.type(screen.getByLabelText('Data da decisão'), '2026-11-10');
    await userEvent.type(screen.getByLabelText('Fundamentação'), 'Descumprimento do regimento');
    await userEvent.type(screen.getByLabelText('Dias de suspensão'), '10');
    await userEvent.type(screen.getByLabelText('Início do efeito'), '2026-11-10');
    await userEvent.click(screen.getByRole('button', { name: 'Registrar decisão' }));
    await waitFor(() => expect(ir).toHaveBeenCalledWith('/decisoes/p1'));
    expect(avisoGuardado()).toContain('registrada');
    const corpo = JSON.parse(chamadas.find((c) => c.metodo === 'POST')!.corpo!);
    expect(corpo).toMatchObject({
      tipo: 'SUSPENSAO',
      alvo: { indicacaoId: 'i1' },
      suspensaoDias: 10,
    });
  });

  it('histórico: descredenciamento mostra o prazo e leva à tela do recurso', async () => {
    api({ ...base, 'GET /decisoes': { corpo: [descredenciamento] } });
    comEu([...REGISTRAR], <Historico />);
    expect(await screen.findByText('Recurso até 17/11/2026')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Registrar recurso' })).toHaveAttribute(
      'href',
      '/decisoes/p1/d1/recurso',
    );
  });

  it('recurso: guarda o aviso de fora do prazo e volta ao histórico', async () => {
    api({
      ...base,
      'POST /decisoes/d1/recurso': {
        status: 201,
        corpo: { aviso: 'Recurso protocolado fora do prazo de 10 dias úteis.' },
      },
    });
    comEu([...REGISTRAR], <Recurso />);
    await userEvent.type(await screen.findByLabelText('Processo SEI do recurso'), '00003/2026');
    await userEvent.type(screen.getByLabelText('Protocolado em'), '2026-12-01');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar recurso' }));
    await waitFor(() => expect(ir).toHaveBeenCalledWith('/decisoes/p1'));
    expect(avisoGuardado()).toContain('fora do prazo');
  });
});
