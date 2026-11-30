import Link from 'next/link';
import { Fragment, type ReactNode } from 'react';

export interface AbaDePagina {
  rotulo: string;
  href: string;
}

export interface ItemDeTrilha {
  rotulo: string;
  href?: string;
}

/**
 * Cabeçalho do modelo do DS: trilha (breadcrumb), título único (`h1`), descrição, ação principal à
 * direita e, quando há, a navegação entre as telas da mesma área. Sem `trilha`, vale "Início › título".
 */
export function CabecalhoDePagina({
  titulo,
  descricao,
  abas,
  atual,
  ariaAbas = 'Seções',
  trilha,
  acao,
}: {
  titulo: string;
  descricao?: ReactNode;
  abas?: AbaDePagina[];
  atual?: string;
  ariaAbas?: string;
  trilha?: ItemDeTrilha[];
  acao?: ReactNode;
}) {
  const caminho: ItemDeTrilha[] = trilha ?? [
    { rotulo: 'Início', href: '/painel' },
    { rotulo: titulo },
  ];
  return (
    <>
      <div className="mn-page-header">
        <div className="mn-page-header-text">
          <nav className="mn-breadcrumb" aria-label="Você está em">
            {caminho.map((c, i) => {
              const ultimo = i === caminho.length - 1;
              return (
                <Fragment key={`${c.rotulo}-${i}`}>
                  {c.href && !ultimo ? (
                    <Link href={c.href} className="mn-breadcrumb-item">
                      {c.rotulo}
                    </Link>
                  ) : (
                    <span className="mn-breadcrumb-item" aria-current={ultimo ? 'page' : undefined}>
                      {c.rotulo}
                    </span>
                  )}
                  {ultimo ? null : (
                    <span className="mn-breadcrumb-sep" aria-hidden="true">
                      /
                    </span>
                  )}
                </Fragment>
              );
            })}
          </nav>
          <h1 className="mn-h1">{titulo}</h1>
          {descricao ? (
            <p className="mn-text-muted" style={{ margin: 0 }}>
              {descricao}
            </p>
          ) : null}
        </div>
        {acao ? <div className="mn-page-header-actions">{acao}</div> : null}
      </div>
      {abas ? (
        <nav aria-label={ariaAbas} className="app-page-nav">
          {abas.map((a) => (
            <Link
              key={a.href}
              href={a.href}
              className="mn-btn mn-btn-sm mn-btn-outline"
              aria-current={a.href === atual ? 'page' : undefined}
            >
              {a.rotulo}
            </Link>
          ))}
        </nav>
      ) : null}
    </>
  );
}

export const ABAS_COWORKING: AbaDePagina[] = [
  { rotulo: 'Funcionamento', href: '/coworking/funcionamento' },
  { rotulo: 'Espaços de trabalho', href: '/coworking/espacos' },
  { rotulo: 'Feriados', href: '/coworking/feriados' },
];

export const ABAS_EDITAIS: AbaDePagina[] = [
  { rotulo: 'Editais', href: '/editais/lista' },
  { rotulo: 'Programas', href: '/editais/programas' },
  { rotulo: 'Ações', href: '/editais/acoes' },
  { rotulo: 'Documentos normativos', href: '/editais/documentos' },
];
