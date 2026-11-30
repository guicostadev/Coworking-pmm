import type { ReactNode } from 'react';

/** Agrupa um bloco da tela (modelo do DS): cartão com título opcional e ação à direita. */
export function Cartao({
  id,
  titulo,
  acao,
  children,
  rotulo,
}: {
  id: string;
  titulo?: string;
  acao?: ReactNode;
  children: ReactNode;
  /** Nome acessível quando não há título visível. */
  rotulo?: string;
}) {
  return (
    <section
      className="mn-card"
      aria-labelledby={titulo ? id : undefined}
      aria-label={titulo ? undefined : rotulo}
    >
      {titulo ? (
        <div className="mn-card-header">
          <h2 className="mn-h2" id={id}>
            {titulo}
          </h2>
          {acao}
        </div>
      ) : null}
      {children}
    </section>
  );
}
