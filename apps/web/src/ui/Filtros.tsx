import type { FormEventHandler, ReactNode } from 'react';

/** Barra de filtros dentro de um cartão (modelo "listagem" do DS). */
export function Filtros({
  rotulo,
  aoEnviar,
  children,
  aoLimpar,
  rotuloDoBotao = 'Buscar',
}: {
  rotulo: string;
  aoEnviar: FormEventHandler<HTMLFormElement>;
  children: ReactNode;
  aoLimpar?: () => void;
  rotuloDoBotao?: string;
}) {
  return (
    <section className="mn-card" aria-label="Filtros">
      <form className="mn-filter-bar" onSubmit={aoEnviar} role="search" aria-label={rotulo}>
        {children}
        <div className="mn-filter-actions">
          <button type="submit" className="mn-btn mn-btn-primary">
            {rotuloDoBotao}
          </button>
          {aoLimpar ? (
            <button type="button" className="mn-btn mn-btn-link" onClick={aoLimpar}>
              Limpar
            </button>
          ) : null}
        </div>
      </form>
    </section>
  );
}
