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

import Autorizacoes from '../app/(painel)/autorizacoes/page';
import Detalhe from '../app/(painel)/autorizacoes/[id]/page';
import Indicar from '../app/(painel)/autorizacoes/[id]/indicar/page';
import Emitir from '../app/(painel)/autorizacoes/nova/page';
import Recepcao from '../app/(painel)/recepcao/page';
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

const pagina = <T,>(itens: T[]) => ({ corpo: { itens, total: itens.length, pagina: 1 } });
const pessoa = {
  id: 'p1',
  nome: 'Maria',
  cpfMascarado: '***.456.789-**',
  perfil: 'ESTUDANTE',
};
const autorizacao = {
  id: 'a1',
  titular: { pessoaId: 'p1', organizacaoId: null },
  titularTipo: 'PESSOA',
  titularNome: 'Maria',
  vinculoRotulo: 'Edital 01/2026 — Residente 3x',
  inicio: '2026-03-10',
  fim: '2026-09-09',
  encerradaEm: null,
  indicacoes: [
    {
      id: 'i1',
      autorizacaoId: 'a1',
      pessoaId: 'p1',
      pessoaNome: 'Maria',
      situacaoBase: 'AGUARDANDO_APROVACAO',
      motivoRecusa: null,
      retiradaEm: null,
      ocupaVaga: false,
    },
  ],
};

describe('telas de autorização e recepção', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    ir.mockReset();
  });

  it('lista: Autorizador começa só com as que aguardam aprovação', async () => {
    const chamadas = api({
      'GET /autorizacoes': pagina([
        {
          id: 'a1',
          titularTipo: 'PESSOA',
          titularNome: 'Maria',
          vinculo: { tipo: 'EDITAL', rotulo: 'Edital 01/2026 — Residente 3x' },
          inicio: '2026-03-10',
          fim: '2026-09-09',
          encerradaEm: null,
          indicacoesPendentes: 1,
          indicacoesTotal: 2,
        },
      ]),
    });
    comEu(['consultar_situacao', 'aprovar_indicacao'], <Autorizacoes />);
    expect(await screen.findByRole('link', { name: 'Maria' })).toHaveAttribute(
      'href',
      '/autorizacoes/a1',
    );
    expect(chamadas[0]!.url).toContain('pendentes=true');
    expect(screen.getByText(/1 aguardando/)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Emitir autorização' })).not.toBeInTheDocument();
  });

  it('detalhe: aprova a indicação e recusa com motivo', async () => {
    const chamadas = api({
      'GET /autorizacoes/a1': { corpo: autorizacao },
      'POST /indicacoes/i1/decisao': { corpo: {} },
    });
    comEu(['consultar_situacao', 'aprovar_indicacao'], <Detalhe />);
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Autorização de Maria' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'Indicar pessoa' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Recusar Maria' }));
    await userEvent.type(
      screen.getByLabelText('Motivo da recusa de Maria'),
      'Documentação incompleta',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar recusa' }));
    await waitFor(() => {
      const post = chamadas.find((c) => c.metodo === 'POST');
      expect(JSON.parse(post!.corpo!)).toEqual({
        decisao: 'RECUSAR',
        motivo: 'Documentação incompleta',
      });
    });
    expect(await screen.findByRole('status')).toHaveTextContent('Indicação recusada');
  });

  it('indicar: quem emite indica uma pessoa encontrada e vê o erro da API', async () => {
    const chamadas = api({
      'GET /autorizacoes/a1': { corpo: { ...autorizacao, indicacoes: [] } },
      'GET /pessoas': pagina([{ ...pessoa, id: 'p9', nome: 'Joana' }]),
      'POST /autorizacoes/a1/indicacoes': {
        status: 409,
        corpo: {
          erro: {
            codigo: 'PESSOA_JA_EM_AUTORIZACAO_VIGENTE',
            mensagem: 'A pessoa já está em uma autorização vigente.',
          },
        },
      },
    });
    comEu(['consultar_situacao', 'emitir_autorizacao'], <Indicar />);
    await userEvent.type(await screen.findByLabelText(/Buscar pessoa a indicar/), 'joana');
    await userEvent.click(screen.getByRole('button', { name: 'Procurar pessoa a indicar' }));
    await userEvent.selectOptions(await screen.findByLabelText('Pessoa a indicar'), 'p9');
    await userEvent.click(screen.getByRole('button', { name: 'Indicar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'já está em uma autorização vigente',
    );
    expect(JSON.parse(chamadas.find((c) => c.metodo === 'POST')!.corpo!)).toEqual({
      pessoaId: 'p9',
    });
    expect(ir).not.toHaveBeenCalled();
  });

  it('detalhe: a indicação é uma tela própria, aberta por um botão do bloco', async () => {
    api({ 'GET /autorizacoes/a1': { corpo: { ...autorizacao, indicacoes: [] } } });
    comEu(['consultar_situacao', 'emitir_autorizacao'], <Detalhe />);
    expect(await screen.findByRole('link', { name: 'Indicar pessoa' })).toHaveAttribute(
      'href',
      '/autorizacoes/a1/indicar',
    );
    expect(screen.queryByLabelText(/Buscar pessoa a indicar/)).not.toBeInTheDocument();
  });

  it('emissão: usa as opções de emissão e vai ao detalhe', async () => {
    const chamadas = api({
      'GET /autorizacoes/opcoes': {
        corpo: {
          editais: [
            {
              id: 'e1',
              numero: '01',
              ano: 2026,
              programa: 'Impulso',
              vigenciaInicio: '2026-01-01',
              vigenciaFim: '2026-12-31',
              modalidades: [{ id: 'm1', nome: 'Residente 3x', vagas: 5 }],
            },
          ],
          acoes: [],
        },
      },
      'GET /pessoas': pagina([pessoa]),
      'POST /autorizacoes': { corpo: { id: 'novo' } },
    });
    comEu(['consultar_situacao', 'emitir_autorizacao'], <Emitir />);
    await userEvent.type(screen.getByLabelText(/Buscar pessoa titular/), 'maria');
    await userEvent.click(screen.getByRole('button', { name: 'Procurar pessoa titular' }));
    await userEvent.selectOptions(await screen.findByLabelText('Pessoa titular'), 'p1');
    await userEvent.selectOptions(await screen.findByLabelText('Edital'), 'e1');
    await userEvent.selectOptions(screen.getByLabelText('Modalidade'), 'm1');
    await userEvent.click(screen.getByRole('button', { name: 'Emitir autorização' }));
    await waitFor(() => expect(ir).toHaveBeenCalledWith('/autorizacoes/novo'));
    expect(JSON.parse(chamadas.find((c) => c.metodo === 'POST')!.corpo!)).toMatchObject({
      titular: { pessoaId: 'p1' },
      vinculo: { editalId: 'e1', modalidadeId: 'm1' },
    });
  });

  it('recepção: CPF vai no corpo e o cartão mostra acesso, foto e turnos', async () => {
    const chamadas = api({
      'POST /situacao/por-cpf': {
        corpo: {
          pessoa,
          foto: '/api/v1/pessoas/p1/foto',
          liberado: true,
          rotulo: 'Acesso liberado',
          aceiteAtualizar: true,
          modalidade: { id: 'm1', nome: 'Residente 3x' },
          acao: null,
          turnos: ['Manhã', 'Tarde'],
          horarios: [],
          vigencia: { inicio: '2026-03-10', fim: '2026-09-09' },
        },
      },
    });
    comEu(['consultar_situacao'], <Recepcao />);
    await userEvent.type(screen.getByLabelText('Nome ou CPF'), '123.456.789-09');
    await userEvent.click(screen.getByRole('button', { name: 'Consultar' }));
    expect(await screen.findByText('Acesso liberado')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Foto de Maria' })).toBeInTheDocument();
    expect(screen.getByText('Manhã, Tarde')).toBeInTheDocument();
    expect(screen.getByText(/Aceite a atualizar/)).toBeInTheDocument();
    expect(chamadas).toHaveLength(1);
    expect(chamadas[0]!.url).toBe('/api/v1/situacao/por-cpf');
  });

  it('recepção: nome com vários resultados pede para escolher; sem acesso mostra o motivo', async () => {
    api({
      'GET /pessoas': pagina([pessoa, { ...pessoa, id: 'p2', nome: 'Mariana' }]),
      'GET /pessoas/p2/situacao': {
        corpo: {
          pessoa: { ...pessoa, id: 'p2', nome: 'Mariana' },
          foto: null,
          liberado: false,
          rotulo: 'Sem acesso',
          motivo: 'Indicação recusada',
          aceiteAtualizar: false,
          modalidade: null,
          acao: null,
          turnos: [],
          horarios: [],
          vigencia: null,
        },
      },
    });
    comEu(['consultar_situacao'], <Recepcao />);
    await userEvent.type(screen.getByLabelText('Nome ou CPF'), 'maria');
    await userEvent.click(screen.getByRole('button', { name: 'Consultar' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Consultar Mariana' }));
    expect(await screen.findByText('Sem acesso')).toBeInTheDocument();
    expect(screen.getByText('Indicação recusada')).toBeInTheDocument();
  });
});
