'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Fragment, useEffect, useState, type ReactNode } from 'react';
import { ErroDaApi } from '../../src/api-cliente';
import { quemSou, sair, type Eu } from '../../src/api-cliente/auth';
import { filtrarMenu, ITENS_MENU } from '../../src/painel/menu';
import { Alerta } from '../../src/ui/Alerta';
import { ProvedorDeEu } from '../../src/painel/EuContexto';
import { AlternarTema } from '../../src/painel/AlternarTema';
import { Icone } from '../../src/ui/Icone';
import { Principal } from '../../src/ui/Principal';
import { TabelasEmpilhaveis } from '../../src/ui/TabelasEmpilhaveis';

/** Moldura do painel: confere a sessão, impõe a troca de senha provisória e filtra o menu. */
export default function LayoutDoPainel({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [eu, setEu] = useState<Eu | null>(null);
  const [falhou, setFalhou] = useState(false);
  const [mvp, setMvp] = useState(true);

  useEffect(() => {
    let ativo = true;
    // Sem resposta, vale o MVP (o mais restrito).
    fetch('/recursos', { cache: 'no-store' })
      .then((r) => r.json() as Promise<{ mvp: boolean }>)
      .then((r) => ativo && setMvp(r.mvp !== false))
      .catch(() => undefined);
    quemSou()
      .then((dados) => {
        if (!ativo) return;
        if (dados.deveTrocarSenha) router.replace('/trocar-senha');
        else setEu(dados);
      })
      .catch((e: unknown) => {
        if (!ativo) return;
        if (e instanceof ErroDaApi && e.status === 401) router.replace('/entrar');
        else if (e instanceof ErroDaApi && e.detalhe.codigo === 'TROCA_DE_SENHA_OBRIGATORIA')
          router.replace('/trocar-senha');
        else setFalhou(true);
      });
    return () => {
      ativo = false;
    };
  }, [router]);

  async function aoSair() {
    await sair().catch(() => undefined);
    router.replace('/entrar');
  }

  if (falhou) {
    return (
      <Principal>
        <Alerta>Não foi possível carregar o painel. Tente novamente em instantes.</Alerta>
      </Principal>
    );
  }
  if (!eu) {
    return (
      <Principal>
        <p role="status">Carregando…</p>
      </Principal>
    );
  }
  return (
    <div className="mn-app">
      <aside className="mn-sidebar" id="menu-lateral">
        <div className="mn-sidebar-brand">
          {/* Logotipo oficial branco (fundo azul da marca), como no modelo app-shell do DS PMM. */}
          <img
            className="mn-sidebar-logo"
            src="/ds-pmm/assets/logo/svg/prefeitura-maringa-branco-horizontal.svg"
            alt="Prefeitura de Maringá — Trabalhando por você"
            width={184}
            height={59}
          />
          <span className="mn-sidebar-title">Coworking Impulso Maringá</span>
        </div>
        <nav className="mn-sidebar-nav" aria-label="Menu principal">
          {filtrarMenu(ITENS_MENU, eu.permissoes, mvp).map((i, n, todos) => (
            <Fragment key={i.href}>
              {i.secao && i.secao !== todos[n - 1]?.secao ? (
                <span className="mn-navsection">{i.secao}</span>
              ) : null}
              <Link
                href={i.href}
                className="mn-navitem"
                aria-current={
                  pathname === i.href || pathname.startsWith(`${i.href}/`) ? 'page' : undefined
                }
              >
                <Icone nome={i.icone} />
                {i.rotulo}
              </Link>
            </Fragment>
          ))}
        </nav>
      </aside>
      <div className="mn-app-main">
        <header className="mn-app-toolbar">
          <div className="mn-row">
            <button
              type="button"
              className="mn-btn mn-btn-outline mn-btn-icon mn-sidebar-toggle"
              data-mn-sidebar-toggle
              aria-controls="menu-lateral"
              aria-expanded="false"
              aria-label="Abrir menu"
            >
              <Icone nome="menu" tamanho={20} />
            </button>
          </div>
          <div className="mn-row">
            <AlternarTema />
            <div className="mn-user">
              <span className="mn-avatar" aria-hidden="true">
                {iniciais(eu.nome)}
              </span>
              <span className="mn-hide-mobile">
                <span className="mn-user-name">{eu.nome}</span>
                <br />
                <span className="mn-user-role">{eu.perfis.join(', ')}</span>
              </span>
            </div>
            <button type="button" className="mn-btn mn-btn-secondary" onClick={aoSair}>
              <Icone nome="logout" tamanho={16} /> Sair
            </button>
          </div>
        </header>
        <Principal className="mn-app-content">
          <TabelasEmpilhaveis />
          <ProvedorDeEu value={eu}>{children}</ProvedorDeEu>
        </Principal>
        <footer className="mn-app-footer">
          Prefeitura de Maringá · AMTECH · Coworking Impulso Maringá
        </footer>
      </div>
    </div>
  );
}

function iniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  const duas = [partes[0], partes.length > 1 ? partes[partes.length - 1] : undefined];
  return duas
    .map((p) => p?.[0] ?? '')
    .join('')
    .toUpperCase();
}
