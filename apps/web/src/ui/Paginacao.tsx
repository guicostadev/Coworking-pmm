/** Rodapé de tabela do DS: "Exibindo X–Y de N" e paginação anterior/próxima com a página atual. */
export function Paginacao({
  pagina,
  total,
  porPagina,
  aoMudar,
}: {
  pagina: number;
  total: number;
  porPagina: number;
  aoMudar: (pagina: number) => void;
}) {
  const ultima = Math.max(1, Math.ceil(total / porPagina));
  const de = total === 0 ? 0 : (pagina - 1) * porPagina + 1;
  const ate = Math.min(total, pagina * porPagina);
  return (
    <div className="mn-table-footer">
      <span>
        Exibindo {de}–{ate} de {total} registro(s)
      </span>
      {ultima > 1 ? (
        <nav className="mn-pagination" aria-label="Paginação">
          <button
            type="button"
            className="mn-page-item"
            disabled={pagina <= 1}
            aria-label="Página anterior"
            onClick={() => aoMudar(pagina - 1)}
          >
            ‹
          </button>
          <button type="button" className="mn-page-item is-active" aria-current="page">
            {pagina}
          </button>
          <span aria-hidden="true">de {ultima}</span>
          <button
            type="button"
            className="mn-page-item"
            disabled={pagina >= ultima}
            aria-label="Próxima página"
            onClick={() => aoMudar(pagina + 1)}
          >
            ›
          </button>
        </nav>
      ) : null}
    </div>
  );
}
