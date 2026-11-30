import { screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api, comEu, lista } from './ajuda';

const ir = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: ir, push: ir }),
  useParams: () => ({ id: 'e1' }),
}));
vi.mock('next/link', () => ({
  default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...r}>
      {children}
    </a>
  ),
}));

import NovoEspaco from '../app/(painel)/coworking/espacos/novo/page';
import Espacos from '../app/(painel)/coworking/espacos/page';
import Autorizacoes from '../app/(painel)/autorizacoes/page';
import Pessoas from '../app/(painel)/pessoas/page';
import Perfis from '../app/(painel)/equipe/perfis/page';
import NovoPerfil from '../app/(painel)/equipe/perfis/novo/page';

/**
 * Padrão das telas administrativas (constituição, princípio IX): a listagem traz cabeçalho com
 * trilha, filtros (quando fazem sentido) e o bloco da listagem com o botão "Novo …"; o cadastro
 * e a edição ficam em telas próprias.
 */
describe('padrão das telas administrativas', () => {
  beforeEach(() => sessionStorage.clear());
  afterEach(() => {
    vi.unstubAllGlobals();
    ir.mockReset();
  });

  it('listagem: cabeçalho com trilha e um só h1, depois o bloco com o botão de cadastro', async () => {
    api({ 'GET /espacos-trabalho': lista([]) });
    comEu(['configurar_coworking'], <Espacos />);
    await screen.findByText(/Nenhum espaço/);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    const trilha = screen.getByRole('navigation', { name: /trilha|breadcrumb|você está em/i });
    expect(within(trilha).getByRole('link', { name: 'Início' })).toBeInTheDocument();
    const botao = screen.getByRole('link', { name: 'Novo espaço' });
    expect(botao).toHaveClass('mn-btn-primary');
    // o botão fica dentro do bloco da listagem, não solto na página
    expect(botao.closest('.mn-card')).not.toBeNull();
  });

  it('listagem com filtros: os filtros vêm antes do bloco da listagem', async () => {
    api({ 'GET /pessoas': lista([]) });
    comEu(['cadastrar_pessoas', 'consultar_situacao'], <Pessoas />);
    const botao = await screen.findByRole('link', { name: /Nova pessoa|Cadastrar pessoa/ });
    const filtros = screen.getAllByRole('search')[0]!;
    expect(filtros.compareDocumentPosition(botao) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('o botão de cadastro some para quem não tem a permissão', async () => {
    api({ 'GET /autorizacoes': lista([]) });
    comEu(['consultar_situacao'], <Autorizacoes />);
    await screen.findByText(/Nenhuma autorização/);
    expect(screen.queryByRole('link', { name: /Emitir autorização/ })).not.toBeInTheDocument();
  });

  it('listagem não traz formulário de cadastro', async () => {
    api({ 'GET /perfis': { corpo: [] } });
    comEu(['gerir_perfis'], <Perfis />);
    await screen.findByRole('link', { name: 'Novo perfil' });
    expect(screen.queryByRole('form')).not.toBeInTheDocument();
  });

  it('cadastro: tela própria com um nível a mais na trilha e h1 com a ação', () => {
    api({});
    comEu(['configurar_coworking'], <NovoEspaco />);
    const h1 = screen.getByRole('heading', { level: 1 });
    expect(h1).toHaveTextContent(/espaço/i);
    const trilha = screen.getByRole('navigation', { name: /trilha|breadcrumb|você está em/i });
    expect(within(trilha).getByRole('link', { name: /Espaços/ })).toHaveAttribute(
      'href',
      '/coworking/espacos',
    );
  });

  it('cadastro: Salvar e Cancelar ficam na barra do formulário e Cancelar volta à listagem', () => {
    api({});
    comEu(['gerir_perfis'], <NovoPerfil />);
    const form = screen.getByRole('form');
    expect(within(form).getByRole('button', { name: 'Criar perfil' })).toBeInTheDocument();
    expect(within(form).getByRole('link', { name: 'Cancelar' })).toHaveAttribute(
      'href',
      '/equipe/perfis',
    );
  });
});
