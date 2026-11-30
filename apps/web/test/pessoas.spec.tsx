import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const ir = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: ir, push: ir }),
  useParams: () => ({ id: 'p1' }),
}));
vi.mock('next/link', () => ({
  default: ({ href, children, ...r }: { href: string; children: ReactNode }) => (
    <a href={href} {...r}>
      {children}
    </a>
  ),
}));

import Organizacao from '../app/(painel)/organizacoes/[id]/page';
import Pessoas from '../app/(painel)/pessoas/page';
import NovaPessoa from '../app/(painel)/pessoas/nova/page';
import Ficha from '../app/(painel)/pessoas/[id]/page';
import EditarPessoa from '../app/(painel)/pessoas/[id]/editar/page';
import EditarOrganizacao from '../app/(painel)/organizacoes/[id]/editar/page';
import Termo from '../app/(painel)/pessoas/[id]/termo/page';
import Vincular from '../app/(painel)/organizacoes/[id]/vincular/page';
import { ProvedorDeEu } from '../src/painel/EuContexto';
import type { Eu } from '../src/api-cliente/auth';

const eu = (permissoes: Eu['permissoes']): Eu => ({
  id: '1',
  nome: 'Carla',
  usuario: 'carla',
  email: 'c@x',
  deveTrocarSenha: false,
  perfis: ['Atendimento'],
  permissoes,
});
const comEu = (permissoes: Eu['permissoes'], ui: ReactNode) =>
  render(<ProvedorDeEu value={eu(permissoes)}>{ui}</ProvedorDeEu>);

function api(rotas: Record<string, { status?: number; corpo?: unknown }>) {
  const chamadas: { url: string; metodo: string; corpo?: unknown; cabecalhos?: unknown }[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const metodo = init?.method ?? 'GET';
      chamadas.push({ url, metodo, corpo: init?.body, cabecalhos: init?.headers });
      const r = rotas[`${metodo} ${url.replace('/api/v1', '').split('?')[0]}`] ?? { status: 404 };
      const status = r.status ?? 200;
      return { ok: status < 400, status, json: async () => r.corpo };
    }),
  );
  return chamadas;
}

const situacao = {
  codigo: 'SEM_AUTORIZACAO',
  rotulo: 'Sem autorização',
  liberado: false,
  aceiteAtualizar: false,
  historico: [],
};
const pessoa = {
  id: 'p1',
  nome: 'Maria',
  nomeCompleto: 'Maria da Silva',
  nomeSocial: null,
  cpfMascarado: '***.456.789-**',
  email: 'maria@x.com',
  perfil: 'ESTUDANTE',
  projetoNome: null,
  projetoDescricao: null,
  temFoto: true,
  menor: false,
  situacaoCadastro: 'COMPLETO',
  podeSerIndicada: true,
  situacaoAcesso: situacao,
  alertaHistorico: null,
  termoResponsavel: null,
  vinculos: [],
};
const lista = (itens: unknown[]) => ({ corpo: { itens, total: itens.length, pagina: 1 } });

describe('telas de pessoas e organizações', () => {
  beforeEach(() => sessionStorage.clear());
  afterEach(() => {
    vi.unstubAllGlobals();
    ir.mockReset();
  });

  it('busca por nome mostra CPF mascarado e situação', async () => {
    const chamadas = api({ 'GET /pessoas': lista([pessoa]) });
    comEu(['consultar_situacao'], <Pessoas />);
    await userEvent.type(screen.getByLabelText('Nome, CPF, e-mail ou projeto'), 'maria');
    await userEvent.click(screen.getByRole('button', { name: 'Buscar' }));
    expect(await screen.findByText('***.456.789-**')).toBeInTheDocument();
    expect(screen.getByText('Sem autorização')).toBeInTheDocument();
    expect(chamadas[0]!.url).toContain('busca=maria');
    expect(screen.queryByRole('link', { name: 'Cadastrar pessoa' })).not.toBeInTheDocument();
  });

  it('busca por CPF vai no corpo (POST), nunca na URL', async () => {
    const chamadas = api({ 'POST /pessoas/busca': lista([pessoa]) });
    comEu(['consultar_situacao', 'cadastrar_pessoas'], <Pessoas />);
    expect(screen.getByRole('link', { name: 'Cadastrar pessoa' })).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Nome, CPF, e-mail ou projeto'), '123.456.789-09');
    await userEvent.click(screen.getByRole('button', { name: 'Buscar' }));
    await screen.findByText('Maria');
    expect(chamadas).toHaveLength(1);
    expect(chamadas[0]!.url).toBe('/api/v1/pessoas/busca');
    expect(chamadas[0]!.url).not.toContain('123');
    expect(JSON.parse(chamadas[0]!.corpo as string)).toEqual({ cpf: '123.456.789-09' });
  });

  it('cadastro: envia multipart e, com CPF repetido, oferece abrir o cadastro existente', async () => {
    const chamadas = api({
      'POST /pessoas': {
        status: 409,
        corpo: {
          erro: {
            codigo: 'CPF_JA_CADASTRADO',
            mensagem: 'Já existe uma pessoa com este CPF. Abra o cadastro existente.',
            pessoaId: 'abc',
          },
        },
      },
    });
    comEu(['cadastrar_pessoas'], <NovaPessoa />);
    await userEvent.type(screen.getByLabelText('Nome completo'), 'Maria da Silva');
    await userEvent.type(screen.getByLabelText('CPF'), '12345678909');
    await userEvent.type(screen.getByLabelText('Data de nascimento'), '1990-05-10');
    await userEvent.type(screen.getByLabelText('E-mail'), 'maria@x.com');
    await userEvent.type(screen.getByLabelText('Telefone com DDD'), '44999998888');
    await userEvent.selectOptions(screen.getByLabelText('Perfil'), 'ESTUDANTE');
    await userEvent.click(screen.getByRole('button', { name: 'Cadastrar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Já existe uma pessoa com este CPF');
    expect(screen.getByRole('link', { name: 'Abrir cadastro existente' })).toHaveAttribute(
      'href',
      '/pessoas/abc',
    );
    const envio = chamadas[0]!;
    expect(envio.corpo).toBeInstanceOf(FormData);
    expect((envio.cabecalhos as Record<string, string>)['Content-Type']).toBeUndefined();
    expect((envio.corpo as FormData).get('nomeCompleto')).toBe('Maria da Silva');
  });

  it('ficha: o CPF só aparece completo depois do pedido explícito, e só com permissão', async () => {
    const chamadas = api({
      'GET /pessoas/p1': { corpo: pessoa },
    });
    comEu(['consultar_situacao'], <Ficha />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Maria' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Foto de Maria' })).toHaveAttribute(
      'src',
      '/api/v1/pessoas/p1/foto',
    );
    expect(screen.queryByRole('button', { name: 'Ver ficha completa' })).not.toBeInTheDocument();
    expect(chamadas.every((c) => !c.url.includes('ficha=completa'))).toBe(true);
  });

  it('ficha: abre a ficha completa e mostra os dados sigilosos', async () => {
    api({
      'GET /pessoas/p1': { corpo: pessoa },
    });
    comEu(['consultar_situacao', 'ver_ficha_completa'], <Ficha />);
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => ({
        ok: true,
        status: 200,
        json: async () =>
          url.includes('ficha=completa')
            ? { ...pessoa, cpf: '12345678909', nascimento: '1990-05-10', telefone: '44999998888' }
            : pessoa,
      })),
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Ver ficha completa' }));
    expect(await screen.findByText('10/05/1990')).toBeInTheDocument();
    expect(screen.getByText('12345678909')).toBeInTheDocument();
  });

  it('ficha de menor sem termo: oferece o link para a tela do termo (com permissão)', async () => {
    api({
      'GET /pessoas/p1': {
        corpo: { ...pessoa, menor: true, situacaoCadastro: 'AGUARDANDO_TERMO' },
      },
    });
    comEu(['consultar_situacao', 'registrar_termo_responsavel'], <Ficha />);
    expect(await screen.findByRole('link', { name: 'Registrar termo' })).toHaveAttribute(
      'href',
      '/pessoas/p1/termo',
    );
    expect(screen.queryByRole('form', { name: 'Termo do responsável' })).not.toBeInTheDocument();
  });

  it('tela do termo: tem o formulário e volta para a ficha', async () => {
    api({ 'GET /pessoas/p1': { corpo: { ...pessoa, menor: true } } });
    comEu(['registrar_termo_responsavel'], <Termo />);
    expect(await screen.findByRole('form', { name: 'Termo do responsável' })).toBeInTheDocument();
    expect(screen.getByLabelText('Nome do responsável')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Cancelar' })).toHaveAttribute('href', '/pessoas/p1');
  });

  it('organização: vincula pessoa encontrada e desliga vínculo', async () => {
    const org = {
      id: 'o1',
      tipo: 'STARTUP',
      cnpj: '11222333000181',
      razaoSocial: 'Startup X',
      nomeFantasia: null,
      projetoNome: null,
      responsavel: null,
      vinculos: [
        {
          id: 'v1',
          pessoaId: 'p1',
          pessoaNome: 'Maria',
          papel: 'RESPONSAVEL',
          inicio: '2026-11-01',
          fim: null,
        },
      ],
    };
    const chamadas = api({
      'GET /organizacoes/p1': { corpo: org },
      'GET /pessoas': lista([pessoa]),
      'POST /organizacoes/o1/vinculos/v1/desligamento': { corpo: {} },
    });
    comEu(['consultar_situacao', 'cadastrar_pessoas'], <Organizacao />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Startup X' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Vincular pessoa' })).toHaveAttribute(
      'href',
      '/organizacoes/p1/vincular',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Desligar Maria' }));
    await waitFor(() => expect(chamadas.some((c) => c.url.endsWith('/desligamento'))).toBe(true));
  });

  it('vincular: procura a pessoa, vincula e volta para a organização', async () => {
    const chamadas = api({
      'GET /organizacoes/p1': {
        corpo: {
          id: 'o1',
          tipo: 'STARTUP',
          cnpj: '11222333000181',
          razaoSocial: 'Startup X',
          nomeFantasia: null,
          projetoNome: null,
          responsavel: null,
          vinculos: [],
        },
      },
      'GET /pessoas': lista([pessoa]),
      'POST /organizacoes/p1/vinculos': { corpo: {} },
    });
    comEu(['cadastrar_pessoas'], <Vincular />);
    await userEvent.type(screen.getByLabelText('Nome, e-mail ou projeto da pessoa'), 'maria');
    await userEvent.click(screen.getByRole('button', { name: 'Procurar' }));
    await userEvent.selectOptions(await screen.findByLabelText('Pessoa'), 'p1');
    await userEvent.click(screen.getByRole('button', { name: 'Vincular' }));
    await waitFor(() => expect(ir).toHaveBeenCalledWith('/organizacoes/p1'));
    expect(chamadas.some((c) => c.url.endsWith('/p1/vinculos') && c.metodo === 'POST')).toBe(true);
  });

  const completa = {
    ...pessoa,
    cpf: '12345678909',
    nascimento: '1992-09-02',
    telefone: '44999998888',
  };

  it('ficha: o botão de editar só aparece com cadastrar e ver a ficha completa', async () => {
    api({ 'GET /pessoas/p1': { corpo: pessoa } });
    comEu(['consultar_situacao', 'cadastrar_pessoas', 'ver_ficha_completa'], <Ficha />);
    expect(await screen.findByRole('link', { name: 'Editar pessoa' })).toHaveAttribute(
      'href',
      '/pessoas/p1/editar',
    );
  });

  it('ficha: sem permissão de cadastrar, não há botão de editar', async () => {
    api({ 'GET /pessoas/p1': { corpo: pessoa } });
    comEu(['consultar_situacao'], <Ficha />);
    await screen.findByRole('heading', { level: 1, name: 'Maria' });
    expect(screen.queryByRole('link', { name: 'Editar pessoa' })).not.toBeInTheDocument();
  });

  it('editar pessoa: vem preenchida, CPF fica travado e salva por PATCH', async () => {
    const chamadas = api({
      'GET /pessoas/p1': { corpo: completa },
      'PATCH /pessoas/p1': { corpo: pessoa },
    });
    comEu(['cadastrar_pessoas', 'ver_ficha_completa'], <EditarPessoa />);
    const nome = await screen.findByLabelText('Nome completo');
    expect(nome).toHaveValue('Maria da Silva');
    expect(screen.getByLabelText('CPF')).toBeDisabled();
    expect(screen.getByLabelText('Telefone com DDD')).toHaveValue('44999998888');
    await userEvent.clear(nome);
    await userEvent.type(nome, 'Maria S. Souza');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar pessoa' }));
    await waitFor(() => expect(ir).toHaveBeenCalledWith('/pessoas/p1'));
    expect(sessionStorage.getItem('coworking:aviso')).toBe('Cadastro atualizado.');
    const patch = chamadas.find((c) => c.metodo === 'PATCH')!;
    expect((patch.corpo as FormData).get('nomeCompleto')).toBe('Maria S. Souza');
    expect((patch.corpo as FormData).has('cpf')).toBe(false);
  });

  it('editar pessoa: mostra o erro da API e fica na tela', async () => {
    api({
      'GET /pessoas/p1': { corpo: completa },
      'PATCH /pessoas/p1': {
        status: 409,
        corpo: { erro: { codigo: 'EMAIL_JA_CADASTRADO', mensagem: 'Este e-mail já está em uso.' } },
      },
    });
    comEu(['cadastrar_pessoas', 'ver_ficha_completa'], <EditarPessoa />);
    await screen.findByLabelText('Nome completo');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar pessoa' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Este e-mail já está em uso.');
    expect(ir).not.toHaveBeenCalled();
  });

  const orgCompleta = {
    id: 'p1',
    tipo: 'STARTUP',
    cnpj: '11222333000181',
    razaoSocial: 'Startup X',
    nomeFantasia: null,
    projetoNome: null,
    responsavel: null,
    vinculos: [],
    email: 'contato@x.com',
    telefone: null,
    projetoDescricao: null,
  };

  it('organização: a ficha tem o botão de editar com a permissão', async () => {
    api({ 'GET /organizacoes/p1': { corpo: orgCompleta } });
    comEu(['consultar_situacao', 'cadastrar_pessoas', 'ver_ficha_completa'], <Organizacao />);
    expect(await screen.findByRole('link', { name: 'Editar organização' })).toHaveAttribute(
      'href',
      '/organizacoes/p1/editar',
    );
  });

  it('editar organização: CNPJ e tipo travados, salva por PATCH e volta à ficha', async () => {
    const chamadas = api({
      'GET /organizacoes/p1': { corpo: orgCompleta },
      'PATCH /organizacoes/p1': { corpo: orgCompleta },
    });
    comEu(['cadastrar_pessoas', 'ver_ficha_completa'], <EditarOrganizacao />);
    const razao = await screen.findByLabelText('Razão social');
    expect(razao).toHaveValue('Startup X');
    expect(screen.getByLabelText('CNPJ')).toBeDisabled();
    expect(screen.getByLabelText('Tipo')).toBeDisabled();
    await userEvent.clear(razao);
    await userEvent.type(razao, 'Startup X Ltda');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar organização' }));
    await waitFor(() => expect(ir).toHaveBeenCalledWith('/organizacoes/p1'));
    expect(sessionStorage.getItem('coworking:aviso')).toBe('Organização atualizada.');
    const corpo = JSON.parse(chamadas.find((c) => c.metodo === 'PATCH')!.corpo as string);
    expect(corpo).toMatchObject({ razaoSocial: 'Startup X Ltda', email: 'contato@x.com' });
    expect(corpo).not.toHaveProperty('cnpj');
  });
});
