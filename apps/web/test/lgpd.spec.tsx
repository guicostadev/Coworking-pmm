import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn() }) }));
vi.mock('next/link', () => ({
  default: ({ href, children, ...r }: { href: string; children: ReactNode }) => (
    <a href={href} {...r}>
      {children}
    </a>
  ),
}));

import DadosPessoais from '../app/(painel)/dados-pessoais/page';
import Retencao from '../app/(painel)/dados-pessoais/retencao/page';
import SemImagem from '../app/(painel)/dados-pessoais/sem-imagem/page';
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

const pessoa = { id: 'p1', nome: 'Maria', cpfMascarado: '***.456.789-**', perfil: 'ESTUDANTE' };
const escolherMaria = async () => {
  await userEvent.type(screen.getByLabelText(/Buscar pessoa/), 'maria');
  await userEvent.click(screen.getByRole('button', { name: 'Procurar pessoa' }));
  await userEvent.selectOptions(
    await screen.findByLabelText('Pessoa', { selector: 'select' }),
    'p1',
  );
};

describe('dados pessoais (US8)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('registra a autorização de imagem de quem ainda não autoriza', async () => {
    const chamadas = api({
      'GET /pessoas': { corpo: { itens: [pessoa], total: 1, pagina: 1 } },
      'GET /pessoas/p1/autorizacao-imagem': { corpo: { vigente: null, historico: [] } },
      'POST /pessoas/p1/autorizacao-imagem': { corpo: { id: 'i1' } },
    });
    comEu(['consultar_situacao', 'registrar_autorizacao_imagem'], <DadosPessoais />);
    await escolherMaria();
    expect(await screen.findByText('Não autoriza')).toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'Registrar requisição' })).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Data da autorização'), '2026-11-30');
    await userEvent.click(screen.getByRole('button', { name: 'Registrar autorização' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Autorização de imagem registrada');
    expect(JSON.parse(chamadas.find((c) => c.metodo === 'POST')!.corpo!)).toEqual({
      data: '2026-11-30',
    });
  });

  it('registra uma requisição e exporta os dados pelo protocolo', async () => {
    const chamadas = api({
      'GET /pessoas': { corpo: { itens: [pessoa], total: 1, pagina: 1 } },
      'GET /pessoas/p1/autorizacao-imagem': { corpo: { vigente: null, historico: [] } },
      'GET /requisicoes-dados': {
        corpo: [
          {
            requisicaoId: 'r1',
            pessoaId: 'p1',
            tipo: 'PORTABILIDADE',
            protocolo: 'PROT-1',
            solicitante: 'Maria',
            registradaEm: '2026-11-30T10:00:00Z',
            atendidaEm: null,
          },
        ],
      },
      'GET /pessoas/p1/exportacao': { corpo: { pessoa: { id: 'p1' } } },
    });
    vi.stubGlobal(
      'URL',
      Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:x'), revokeObjectURL: vi.fn() }),
    );
    comEu(['consultar_situacao', 'exportar_dados_pessoais'], <DadosPessoais />);
    await escolherMaria();
    await userEvent.click(
      await screen.findByRole('button', { name: 'Exportar dados do protocolo PROT-1' }),
    );
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Exportação gerada para o protocolo PROT-1',
    );
    expect(chamadas.some((c) => c.url.includes('exportacao?requisicao=r1'))).toBe(true);
  });

  it('retenção: edita o prazo de uma regra', async () => {
    const chamadas = api({
      'GET /retencao/regras': {
        corpo: [
          {
            tipo: 'FOTO_ROSTO',
            prazoDias: 365,
            referencia: 'LGPD art. 16',
            atualizadoEm: '2026-01-01T00:00:00Z',
          },
        ],
      },
      'PUT /retencao/regras/FOTO_ROSTO': { corpo: {} },
    });
    comEu(['configurar_retencao'], <Retencao />);
    await userEvent.click(
      await screen.findByRole('button', { name: /Editar regra: Foto do rosto/ }),
    );
    const prazo = screen.getByLabelText('Prazo em dias');
    await userEvent.clear(prazo);
    await userEvent.type(prazo, '180');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar regra' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Regra de retenção atualizada');
    expect(JSON.parse(chamadas.find((c) => c.metodo === 'PUT')!.corpo!)).toEqual({
      prazoDias: 180,
      referencia: 'LGPD art. 16',
    });
  });

  it('lista quem não autoriza imagem', async () => {
    api({
      'GET /lgpd/imagem/nao-autorizam': {
        corpo: { itens: [{ id: 'p1', nome: 'Maria', perfil: 'ESTUDANTE' }], total: 1, pagina: 1 },
      },
    });
    comEu(['consultar_situacao'], <SemImagem />);
    await waitFor(() =>
      expect(screen.getByRole('link', { name: 'Maria' })).toHaveAttribute('href', '/pessoas/p1'),
    );
  });
});
