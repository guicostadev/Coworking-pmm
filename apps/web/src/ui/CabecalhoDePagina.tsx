import Link from 'next/link';
import type { ReactNode } from 'react';

export interface AbaDePagina {
  rotulo: string;
  href: string;
}

/** Título único da página (`h1`) e, quando há, a navegação entre as telas da mesma área. */
export function CabecalhoDePagina({
  titulo,
  descricao,
  abas,
  atual,
  ariaAbas = 'Seções',
}: {
  titulo: string;
  descricao?: ReactNode;
  abas?: AbaDePagina[];
  atual?: string;
  ariaAbas?: string;
}) {
  return (
    <>
      <div className="mn-page-header">
        <div className="mn-page-header-text">
          <h1 className="mn-h1">{titulo}</h1>
          {descricao ? <p>{descricao}</p> : null}
        </div>
      </div>
      {abas ? (
        <nav aria-label={ariaAbas} className="mn-page-nav">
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
