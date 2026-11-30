import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api, avisoGuardado, comEu } from './ajuda';

const ir = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: ir, push: ir }),
  useParams: () => ({ pessoaId: 'p1', tipo: 'FOTO_ROSTO' }),
}));
vi.mock('next/link', () => ({
  default: ({ href, children, ...r }: { href: string; children: ReactNode }) => (
    <a href={href} {...r}>
      {children}
    </a>
  ),
}));

import DadosPessoais from '../app/(painel)/dados-pessoais/page';
import FichaLgpd from '../app/(painel)/dados-pessoais/[pessoaId]/page';
import NovaImagem from '../app/(painel)/dados-pessoais/[pessoaId]/imagem/nova/page';
import NovaRequisicao from '../app/(painel)/dados-pessoais/[pessoaId]/requisicoes/nova/page';
import EditarRegra from '../app/(painel)/dados-pessoais/retencao/[tipo]/editar/page';
import Retencao from '../app/(painel)/dados-pessoais/retencao/page';
import SemImagem from '../app/(painel)/dados-pessoais/sem-imagem/page';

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
  beforeEach(() => sessionStorage.clear());
  afterEach(() => {
    vi.unstubAllGlobals();
    ir.mockReset();
  });

  it('busca: escolher a pessoa leva à tela de dados dela', async () => {
    api({ 'GET /pessoas': { corpo: { itens: [pessoa], total: 1, pagina: 1 } } });
    comEu(['consultar_situacao'], <DadosPessoais />);
    await escolherMaria();
    await waitFor(() => expect(ir).toHaveBeenCalledWith('/dados-pessoais/p1'));
  });

  it('dados da pessoa: mostra a situação e leva às telas de registro, sem formulários', async () => {
    api({
      'GET /pessoas/p1': { corpo: pessoa },
      'GET /pessoas/p1/autorizacao-imagem': { corpo: { vigente: null, historico: [] } },
      'GET /requisicoes-dados': { corpo: [] },
    });
    comEu(
      ['consultar_situacao', 'registrar_autorizacao_imagem', 'exportar_dados_pessoais'],
      <FichaLgpd />,
    );
    expect(await screen.findByText('Não autoriza')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Registrar autorização' })).toHaveAttribute(
      'href',
      '/dados-pessoais/p1/imagem/nova',
    );
    expect(screen.getByRole('link', { name: 'Registrar requisição' })).toHaveAttribute(
      'href',
      '/dados-pessoais/p1/requisicoes/nova',
    );
    expect(screen.queryByLabelText('Data da autorização')).not.toBeInTheDocument();
  });

  it('nova autorização de imagem: registra e volta aos dados da pessoa', async () => {
    const chamadas = api({
      'GET /pessoas/p1': { corpo: pessoa },
      'POST /pessoas/p1/autorizacao-imagem': { corpo: { id: 'i1' } },
    });
    comEu(['registrar_autorizacao_imagem'], <NovaImagem />);
    await userEvent.type(await screen.findByLabelText('Data da autorização'), '2026-11-30');
    await userEvent.click(screen.getByRole('button', { name: 'Registrar autorização' }));
    await waitFor(() => expect(ir).toHaveBeenCalledWith('/dados-pessoais/p1'));
    expect(avisoGuardado()).toBe('Autorização de imagem registrada.');
    expect(JSON.parse(chamadas.find((c) => c.metodo === 'POST')!.corpo!)).toEqual({
      data: '2026-11-30',
    });
  });

  it('nova requisição: registra com o protocolo e volta aos dados da pessoa', async () => {
    const chamadas = api({
      'GET /pessoas/p1': { corpo: pessoa },
      'POST /requisicoes-dados': { corpo: { requisicaoId: 'r1' } },
    });
    comEu(['exportar_dados_pessoais'], <NovaRequisicao />);
    await userEvent.type(await screen.findByLabelText('Número do protocolo'), 'PROT-1');
    await userEvent.type(screen.getByLabelText('Quem solicitou'), 'Maria');
    await userEvent.click(screen.getByRole('button', { name: 'Registrar requisição' }));
    await waitFor(() => expect(ir).toHaveBeenCalledWith('/dados-pessoais/p1'));
    expect(avisoGuardado()).toBe('Requisição registrada.');
    expect(JSON.parse(chamadas.find((c) => c.metodo === 'POST')!.corpo!)).toMatchObject({
      pessoaId: 'p1',
      protocolo: 'PROT-1',
      solicitante: 'Maria',
    });
  });

  it('exporta os dados pelo protocolo da requisição', async () => {
    const chamadas = api({
      'GET /pessoas/p1': { corpo: pessoa },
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
    comEu(['consultar_situacao', 'exportar_dados_pessoais'], <FichaLgpd />);
    await userEvent.click(
      await screen.findByRole('button', { name: 'Exportar dados do protocolo PROT-1' }),
    );
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Exportação gerada para o protocolo PROT-1',
    );
    expect(chamadas.some((c) => c.url.includes('exportacao?requisicao=r1'))).toBe(true);
  });

  const regras = {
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
  };

  it('retenção: a lista leva à edição da regra, sem formulário', async () => {
    api(regras);
    comEu(['configurar_retencao'], <Retencao />);
    expect(
      await screen.findByRole('link', { name: /Editar regra: Foto do rosto/ }),
    ).toHaveAttribute('href', '/dados-pessoais/retencao/FOTO_ROSTO/editar');
    expect(screen.queryByLabelText('Prazo em dias')).not.toBeInTheDocument();
  });

  it('editar regra de retenção: salva o prazo e volta para a lista', async () => {
    const chamadas = api({ ...regras, 'PUT /retencao/regras/FOTO_ROSTO': { corpo: {} } });
    comEu(['configurar_retencao'], <EditarRegra />);
    const prazo = await screen.findByLabelText('Prazo em dias');
    await userEvent.clear(prazo);
    await userEvent.type(prazo, '180');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar regra' }));
    await waitFor(() => expect(ir).toHaveBeenCalledWith('/dados-pessoais/retencao'));
    expect(avisoGuardado()).toBe('Regra de retenção atualizada.');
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
