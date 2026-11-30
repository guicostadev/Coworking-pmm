import type { ReactNode } from 'react';
import { Icone } from './Icone';

/** Estado vazio do DS: ícone, título, explicação e, se houver, uma saída (limpar filtros, cadastrar). */
export function EstadoVazio({
  titulo,
  texto,
  acao,
}: {
  titulo: string;
  texto?: string;
  acao?: ReactNode;
}) {
  return (
    <section className="mn-card" aria-label={titulo}>
      <div className="mn-empty-state">
        <div className="mn-empty-state-icon">
          <Icone nome="inbox" tamanho={26} />
        </div>
        <div className="mn-empty-state-title">{titulo}</div>
        {texto ? <p className="mn-empty-state-text">{texto}</p> : null}
        {acao}
      </div>
    </section>
  );
}
