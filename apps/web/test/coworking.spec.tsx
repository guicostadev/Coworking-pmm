import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api, avisoGuardado, comEu, lista } from './ajuda';

const ir = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: ir, push: ir }),
  useParams: () => ({ id: 'e1' }),
  redirect: vi.fn(),
}));
vi.mock('next/link', () => ({
  default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...r}>
      {children}
    </a>
  ),
}));

import EditarEspaco from '../app/(painel)/coworking/espacos/[id]/editar/page';
import NovoEspaco from '../app/(painel)/coworking/espacos/novo/page';
import Espacos from '../app/(painel)/coworking/espacos/page';
import NovoFeriado from '../app/(painel)/coworking/feriados/novo/page';
import Feriados from '../app/(painel)/coworking/feriados/page';
import NovaExcecao from '../app/(painel)/coworking/funcionamento/excecoes/nova/page';
import Funcionamento from '../app/(painel)/coworking/funcionamento/page';
import NovoHorario from '../app/(painel)/coworking/funcionamento/novo/page';

const CONFIGURAR = ['configurar_coworking'] as const;

describe('telas de coworking', () => {
  beforeEach(() => sessionStorage.clear());
  afterEach(() => {
    vi.unstubAllGlobals();
    ir.mockReset();
  });

  it('feriados: lista, mostra a data em português e remove (204)', async () => {
    const chamadas = api({
      'GET /feriados': lista([
        { id: 'f1', data: '2026-12-25', descricao: 'Natal', abrangencia: 'NACIONAL' },
      ]),
      'DELETE /feriados/f1': { status: 204 },
    });
    comEu([...CONFIGURAR], <Feriados />);
    expect(await screen.findByText('25/12/2026')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Remover o feriado Natal' }));
    await waitFor(() => expect(chamadas.some((c) => c.metodo === 'DELETE')).toBe(true));
  });

  it('feriados: o cadastro não fica na lista, só o botão para a tela própria', async () => {
    api({ 'GET /feriados': lista([]) });
    comEu([...CONFIGURAR], <Feriados />);
    expect(await screen.findByText('Nenhum feriado cadastrado')).toBeInTheDocument();
    expect(screen.queryByLabelText('Descrição')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Novo feriado' })).toHaveAttribute(
      'href',
      '/coworking/feriados/novo',
    );
  });

  it('feriados: sem a permissão de configurar, não há botão de cadastro', async () => {
    api({ 'GET /feriados': lista([]) });
    comEu(['consultar_situacao'], <Feriados />);
    await screen.findByText('Nenhum feriado cadastrado');
    expect(screen.queryByRole('link', { name: 'Novo feriado' })).not.toBeInTheDocument();
  });

  it('novo feriado: mostra o erro da API num alerta e fica na tela', async () => {
    api({
      'POST /feriados': {
        status: 409,
        corpo: { erro: { codigo: 'DATA_DUPLICADA', mensagem: 'Já existe um feriado nesta data.' } },
      },
    });
    comEu([...CONFIGURAR], <NovoFeriado />);
    await userEvent.type(screen.getByLabelText('Data'), '2026-12-25');
    await userEvent.type(screen.getByLabelText('Descrição'), 'Natal');
    await userEvent.click(screen.getByRole('button', { name: 'Cadastrar feriado' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Já existe um feriado nesta data.');
    expect(ir).not.toHaveBeenCalled();
  });

  it('novo feriado: salva, deixa o aviso e volta para a lista', async () => {
    api({ 'POST /feriados': { corpo: {} } });
    comEu([...CONFIGURAR], <NovoFeriado />);
    await userEvent.type(screen.getByLabelText('Data'), '2026-12-25');
    await userEvent.type(screen.getByLabelText('Descrição'), 'Natal');
    await userEvent.click(screen.getByRole('button', { name: 'Cadastrar feriado' }));
    await waitFor(() => expect(ir).toHaveBeenCalledWith('/coworking/feriados'));
    expect(avisoGuardado()).toBe('Feriado cadastrado.');
    expect(screen.getByRole('link', { name: 'Cancelar' })).toHaveAttribute(
      'href',
      '/coworking/feriados',
    );
  });

  it('espaços: lista, leva à edição e alterna a situação', async () => {
    const chamadas = api({
      'GET /espacos-trabalho': lista([{ id: 'e1', nome: 'Mesa 1', capacidade: 1, ativo: true }]),
      'PUT /espacos-trabalho/e1': { corpo: {} },
    });
    comEu([...CONFIGURAR], <Espacos />);
    expect(await screen.findByText('Mesa 1')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Editar Mesa 1' })).toHaveAttribute(
      'href',
      '/coworking/espacos/e1/editar',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Desativar Mesa 1' }));
    await waitFor(() => {
      const put = chamadas.find((c) => c.metodo === 'PUT');
      expect(JSON.parse(put!.corpo!)).toEqual({ nome: 'Mesa 1', capacidade: 1, ativo: false });
    });
  });

  it('novo espaço: cadastra e volta para a lista', async () => {
    const chamadas = api({ 'POST /espacos-trabalho': { corpo: {} } });
    comEu([...CONFIGURAR], <NovoEspaco />);
    await userEvent.type(screen.getByLabelText('Nome'), 'Mesa 2');
    await userEvent.click(screen.getByRole('button', { name: 'Cadastrar espaço' }));
    await waitFor(() => expect(ir).toHaveBeenCalledWith('/coworking/espacos'));
    expect(JSON.parse(chamadas.find((c) => c.metodo === 'POST')!.corpo!)).toMatchObject({
      nome: 'Mesa 2',
      capacidade: 1,
    });
    expect(avisoGuardado()).toBe('Espaço cadastrado.');
  });

  it('editar espaço: o formulário vem preenchido e salva por PUT', async () => {
    const chamadas = api({
      'GET /espacos-trabalho': lista([{ id: 'e1', nome: 'Mesa 1', capacidade: 2, ativo: true }]),
      'PUT /espacos-trabalho/e1': { corpo: {} },
    });
    comEu([...CONFIGURAR], <EditarEspaco />);
    const nome = await screen.findByLabelText('Nome');
    expect(nome).toHaveValue('Mesa 1');
    await userEvent.clear(nome);
    await userEvent.type(nome, 'Mesa 1A');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar espaço' }));
    await waitFor(() => expect(ir).toHaveBeenCalledWith('/coworking/espacos'));
    expect(JSON.parse(chamadas.find((c) => c.metodo === 'PUT')!.corpo!)).toEqual({
      nome: 'Mesa 1A',
      capacidade: 2,
      ativo: true,
    });
  });

  const horario = {
    corpo: {
      data: '2026-11-30',
      vigenteDesde: '2026-01-01',
      turnos: [{ diaSemana: 1, nome: 'Manhã', inicio: '08:00', fim: '12:00', exigeReserva: false }],
      excecoes: [],
      feriado: null,
    },
  };

  it('funcionamento: mostra o horário em vigor e leva às telas de novo horário e nova exceção', async () => {
    api({ 'GET /funcionamento': horario });
    comEu([...CONFIGURAR], <Funcionamento />);
    expect(await screen.findByText('Segunda-feira')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Novo horário' })).toHaveAttribute(
      'href',
      '/coworking/funcionamento/novo',
    );
    expect(screen.getByRole('link', { name: 'Nova exceção' })).toHaveAttribute(
      'href',
      '/coworking/funcionamento/excecoes/nova',
    );
    expect(screen.queryByLabelText('Nome do turno')).not.toBeInTheDocument();
  });

  it('novo horário: envia a configuração, deixa o aviso e volta ao funcionamento', async () => {
    const chamadas = api({
      'POST /funcionamento': { corpo: { id: 'c1', vigenteDesde: '2027-01-01' } },
    });
    comEu([...CONFIGURAR], <NovoHorario />);
    await userEvent.type(screen.getByLabelText('Vale a partir de'), '2027-01-01');
    await userEvent.type(screen.getByLabelText('Nome do turno'), 'Manhã');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar horário' }));
    await waitFor(() => expect(ir).toHaveBeenCalledWith('/coworking/funcionamento'));
    expect(JSON.parse(chamadas.find((c) => c.metodo === 'POST')!.corpo!).vigenteDesde).toBe(
      '2027-01-01',
    );
    expect(avisoGuardado()).toContain('01/01/2027');
  });

  it('nova exceção: registra o fechamento e volta ao funcionamento', async () => {
    const chamadas = api({ 'POST /excecoes-data': { corpo: { id: 'x1' } } });
    comEu([...CONFIGURAR], <NovaExcecao />);
    await userEvent.type(screen.getByLabelText('Data'), '2026-12-24');
    await userEvent.type(screen.getByLabelText('Motivo'), 'Ponto facultativo');
    await userEvent.click(screen.getByRole('button', { name: 'Registrar exceção' }));
    await waitFor(() => expect(ir).toHaveBeenCalledWith('/coworking/funcionamento'));
    expect(JSON.parse(chamadas.find((c) => c.metodo === 'POST')!.corpo!)).toMatchObject({
      data: '2026-12-24',
      tipo: 'FECHADO',
    });
    expect(avisoGuardado()).toContain('24/12/2026');
  });
});
