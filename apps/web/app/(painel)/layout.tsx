'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { ErroDaApi } from '../../src/api-cliente';
import { quemSou, sair, type Eu } from '../../src/api-cliente/auth';
import { filtrarMenu, ITENS_MENU } from '../../src/painel/menu';
import { Alerta } from '../../src/ui/Alerta';
import { ProvedorDeEu } from '../../src/painel/EuContexto';
import { AlternarTema } from '../../src/painel/AlternarTema';
import { Icone } from '../../src/ui/Icone';
import { Principal } from '../../src/ui/Principal';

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
            src="/ds-pmm/logo/prefeitura-maringa-branco-horizontal.svg"
            alt="Prefeitura de Maringá — Trabalhando por você"
            width={184}
            height={59}
          />
          <span className="mn-sidebar-title">Coworking Impulso Maringá</span>
        </div>
        <nav className="mn-sidebar-nav" aria-label="Menu principal">
          {filtrarMenu(ITENS_MENU, eu.permissoes, mvp).map((i) => (
            <Link
              key={i.href}
              href={i.href}
              className="mn-navitem"
              aria-current={
                pathname === i.href || pathname.startsWith(`${i.href}/`) ? 'page' : undefined
              }
            >
              <Icone nome={i.icone} />
              {i.rotulo}
            </Link>
          ))}
        </nav>
      </aside>
      <div className="mn-app-main">
        <header className="mn-app-toolbar">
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
          <span>
            {eu.nome} · {eu.perfis.join(', ')}
          </span>
          <AlternarTema />
          <button type="button" className="mn-btn mn-btn-secondary" onClick={aoSair}>
            <Icone nome="logout" tamanho={16} /> Sair
          </button>
        </header>
        <Principal className="mn-app-content">
          <ProvedorDeEu value={eu}>{children}</ProvedorDeEu>
        </Principal>
      </div>
    </div>
  );
}
