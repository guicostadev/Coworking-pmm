import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api, avisoGuardado, comEu, lista } from './ajuda';

const ir = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: ir, push: ir }),
  useParams: () => ({ id: 'ed1', mid: 'm1' }),
  redirect: vi.fn(),
}));
vi.mock('next/link', () => ({
  default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...r}>
      {children}
    </a>
  ),
}));

import NovaAcao from '../app/(painel)/editais/acoes/nova/page';
import Acoes from '../app/(painel)/editais/acoes/page';
import NovaVersaoDeDocumento from '../app/(painel)/editais/documentos/nova/page';
import Documentos from '../app/(painel)/editais/documentos/page';
import EditarEdital from '../app/(painel)/editais/lista/[id]/editar/page';
import EditarModalidade from '../app/(painel)/editais/lista/[id]/modalidades/[mid]/editar/page';
import NovaModalidade from '../app/(painel)/editais/lista/[id]/modalidades/nova/page';
import FichaDoEdital from '../app/(painel)/editais/lista/[id]/page';
import NovoEdital from '../app/(painel)/editais/lista/novo/page';
import ListaDeEditais from '../app/(painel)/editais/lista/page';
import NovoPrograma from '../app/(painel)/editais/programas/novo/page';
import Programas from '../app/(painel)/editais/programas/page';

const GERIR = ['gerir_editais_acoes'] as const;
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
  beforeEach(() => sessionStorage.clear());
  afterEach(() => {
    vi.unstubAllGlobals();
    ir.mockReset();
  });

  it('lista os editais com o nome do programa, o link para a ficha e o botão de cadastro', async () => {
    api({ 'GET /editais': lista([edital]), 'GET /programas': lista([programa]) });
    comEu([...GERIR], <ListaDeEditais />);
    const link = await screen.findByRole('link', { name: '01/2026' });
    expect(link).toHaveAttribute('href', '/editais/lista/ed1');
    expect(screen.getAllByText('Impulso').length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: 'Novo edital' })).toHaveAttribute(
      'href',
      '/editais/lista/novo',
    );
    expect(screen.queryByLabelText('Vagas do edital')).not.toBeInTheDocument();
  });

  it('lista: o filtro por número esconde os editais que não combinam', async () => {
    api({ 'GET /editais': lista([edital]), 'GET /programas': lista([programa]) });
    comEu([...GERIR], <ListaDeEditais />);
    await screen.findByRole('link', { name: '01/2026' });
    await userEvent.type(screen.getByLabelText('Número ou ano'), '99');
    await userEvent.click(screen.getByRole('button', { name: 'Filtrar' }));
    expect(await screen.findByText('Nenhum edital encontrado')).toBeInTheDocument();
  });

  it('novo edital: mostra erro da API no alerta e fica na tela', async () => {
    api({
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
    comEu([...GERIR], <NovoEdital />);
    await userEvent.selectOptions(
      await screen.findByLabelText('Programa'),
      '11111111-1111-4111-8111-111111111111',
    );
    await userEvent.type(screen.getByLabelText('Número'), '01');
    await userEvent.type(screen.getByLabelText('Vigência: início'), '2026-01-01');
    await userEvent.type(screen.getByLabelText('Vigência: fim'), '2026-12-31');
    await userEvent.type(screen.getByLabelText('Vagas do edital'), '40');
    await userEvent.click(screen.getByRole('button', { name: 'Cadastrar edital' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Já existe um edital');
    expect(ir).not.toHaveBeenCalled();
  });

  it('novo edital: salva e vai à ficha do edital criado', async () => {
    api({
      'GET /programas': lista([programa]),
      'POST /editais': { corpo: { ...edital, id: 'novo1' } },
    });
    comEu([...GERIR], <NovoEdital />);
    await userEvent.selectOptions(
      await screen.findByLabelText('Programa'),
      '11111111-1111-4111-8111-111111111111',
    );
    await userEvent.type(screen.getByLabelText('Número'), '01');
    await userEvent.type(screen.getByLabelText('Vigência: início'), '2026-01-01');
    await userEvent.type(screen.getByLabelText('Vigência: fim'), '2026-12-31');
    await userEvent.type(screen.getByLabelText('Vagas do edital'), '40');
    await userEvent.click(screen.getByRole('button', { name: 'Cadastrar edital' }));
    await waitFor(() => expect(ir).toHaveBeenCalledWith('/editais/lista/novo1'));
    expect(avisoGuardado()).toBe('Edital cadastrado.');
  });

  it('ficha: mostra os dados e as modalidades, com botão e link para as telas próprias', async () => {
    api({ 'GET /editais/ed1': { corpo: edital }, 'GET /programas': lista([programa]) });
    comEu([...GERIR], <FichaDoEdital />);
    expect(await screen.findByRole('heading', { name: 'Edital 01/2026' })).toBeInTheDocument();
    expect(screen.getByText('20')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Nova modalidade' })).toHaveAttribute(
      'href',
      '/editais/lista/ed1/modalidades/nova',
    );
    expect(screen.getByRole('link', { name: 'Editar a modalidade Residente 3x' })).toHaveAttribute(
      'href',
      '/editais/lista/ed1/modalidades/m1/editar',
    );
    expect(screen.getByRole('link', { name: 'Editar edital' })).toHaveAttribute(
      'href',
      '/editais/lista/ed1/editar',
    );
    expect(screen.queryByRole('form')).not.toBeInTheDocument();
  });

  it('editar edital: o formulário vem preenchido e salva por PUT', async () => {
    const chamadas = api({
      'GET /editais/ed1': { corpo: edital },
      'GET /programas': lista([programa]),
      'PUT /editais/ed1': { corpo: edital },
    });
    comEu([...GERIR], <EditarEdital />);
    const vagas = await screen.findByLabelText('Vagas do edital');
    expect(vagas).toHaveValue(40);
    await userEvent.clear(vagas);
    await userEvent.type(vagas, '50');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar edital' }));
    await waitFor(() => expect(ir).toHaveBeenCalledWith('/editais/lista/ed1'));
    expect(JSON.parse(chamadas.find((c) => c.metodo === 'PUT')!.corpo!).vagasTotal).toBe(50);
  });

  it('nova modalidade: converte horas em minutos e volta à ficha', async () => {
    const chamadas = api({
      'GET /editais/ed1': { corpo: edital },
      'GET /funcionamento': funcionamento,
      'POST /editais/ed1/modalidades': { corpo: {} },
    });
    comEu([...GERIR], <NovaModalidade />);
    const form = await screen.findByRole('form', { name: 'Modalidade nova' });
    await userEvent.type(within(form).getByLabelText('Nome da modalidade'), 'Residente 5x');
    await userEvent.type(within(form).getByLabelText('Carga horária semanal (horas)'), '20');
    await userEvent.type(within(form).getByLabelText('Vagas da modalidade'), '10');
    await userEvent.click(await within(form).findByRole('checkbox', { name: 'Manhã' }));
    await userEvent.click(within(form).getByRole('button', { name: 'Cadastrar modalidade' }));
    await waitFor(() => expect(ir).toHaveBeenCalledWith('/editais/lista/ed1'));
    expect(JSON.parse(chamadas.find((c) => c.metodo === 'POST')!.corpo!)).toMatchObject({
      nome: 'Residente 5x',
      cargaHorariaSemanalMin: 1200,
      turnos: ['Manhã'],
      vagas: 10,
    });
  });

  it('editar modalidade: mostra as horas e salva por PUT', async () => {
    const chamadas = api({
      'GET /editais/ed1': { corpo: edital },
      'GET /funcionamento': funcionamento,
      'PUT /editais/ed1/modalidades/m1': { corpo: {} },
    });
    comEu([...GERIR], <EditarModalidade />);
    const horas = await screen.findByLabelText('Carga horária semanal (horas)');
    expect(horas).toHaveValue(20);
    await userEvent.click(screen.getByRole('button', { name: 'Salvar modalidade' }));
    await waitFor(() => expect(ir).toHaveBeenCalledWith('/editais/lista/ed1'));
    expect(JSON.parse(chamadas.find((c) => c.metodo === 'PUT')!.corpo!)).toMatchObject({
      nome: 'Residente 3x',
      cargaHorariaSemanalMin: 1200,
    });
  });

  it('programas: alterna a situação mantendo nome e descrição; o cadastro é outra tela', async () => {
    const chamadas = api({
      'GET /programas': lista([programa]),
      'PUT /programas/11111111-1111-4111-8111-111111111111': { corpo: {} },
    });
    comEu([...GERIR], <Programas />);
    expect(await screen.findByRole('link', { name: 'Novo programa' })).toHaveAttribute(
      'href',
      '/editais/programas/novo',
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Desativar Impulso' }));
    await waitFor(() => {
      const put = chamadas.find((c) => c.metodo === 'PUT');
      expect(JSON.parse(put!.corpo!)).toEqual({ nome: 'Impulso', descricao: null, ativo: false });
    });
  });

  it('novo programa: cadastra e volta para a lista', async () => {
    api({ 'POST /programas': { corpo: {} } });
    comEu([...GERIR], <NovoPrograma />);
    await userEvent.type(screen.getByLabelText('Nome'), 'Impulso');
    await userEvent.click(screen.getByRole('button', { name: 'Cadastrar programa' }));
    await waitFor(() => expect(ir).toHaveBeenCalledWith('/editais/programas'));
    expect(avisoGuardado()).toBe('Programa cadastrado.');
  });

  const instituicoes = {
    'GET /organizacoes': lista([
      { id: 'o1', tipo: 'INSTITUICAO', razaoSocial: 'Escola Tech', nomeFantasia: null },
      { id: 'o2', tipo: 'STARTUP', razaoSocial: 'Startup X', nomeFantasia: null },
    ]),
  };

  it('ações: a lista tem filtro e botão; só a tela própria oferece instituições e turnos', async () => {
    api({ 'GET /acoes': lista([]), ...instituicoes, 'GET /programas': lista([programa]) });
    comEu([...GERIR], <Acoes />);
    expect(await screen.findByRole('link', { name: 'Nova ação' })).toHaveAttribute(
      'href',
      '/editais/acoes/nova',
    );
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it('nova ação: só oferece instituições e turnos do funcionamento', async () => {
    api({
      'GET /acoes': lista([]),
      ...instituicoes,
      'GET /programas': lista([programa]),
      'GET /funcionamento': funcionamento,
    });
    comEu([...GERIR], <NovaAcao />);
    expect(await screen.findByRole('option', { name: 'Escola Tech' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Startup X' })).not.toBeInTheDocument();
    expect(
      await screen.findByRole('checkbox', { name: /Segunda-feira — Manhã/ }),
    ).toBeInTheDocument();
  });

  const vigentes = {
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
  };

  it('documentos: lista os vigentes e leva à tela de nova versão', async () => {
    api({ 'GET /documentos-normativos/vigentes': vigentes });
    comEu([...GERIR], <Documentos />);
    expect(await screen.findByText('Decreto nº 1846/2026')).toBeInTheDocument();
    expect(screen.getByText('Nenhum em vigor')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Nova versão' })).toHaveAttribute(
      'href',
      '/editais/documentos/nova',
    );
  });

  it('nova versão de documento: publica e volta para a lista com o aviso', async () => {
    const chamadas = api({ 'POST /documentos-normativos': { corpo: {} } });
    comEu([...GERIR], <NovaVersaoDeDocumento />);
    await userEvent.type(screen.getByLabelText('Identificação'), 'Decreto nº 2000/2027');
    await userEvent.type(screen.getByLabelText('Versão'), '2');
    await userEvent.type(screen.getByLabelText('Em vigor desde'), '2027-01-01');
    await userEvent.type(screen.getByLabelText('Texto integral'), 'Texto novo');
    await userEvent.click(screen.getByRole('button', { name: 'Publicar versão' }));
    await waitFor(() => expect(ir).toHaveBeenCalledWith('/editais/documentos'));
    expect(avisoGuardado()).toContain('Nova versão publicada');
    expect(JSON.parse(chamadas.find((c) => c.metodo === 'POST')!.corpo!).tipo).toBe('REGIMENTO');
  });
});
