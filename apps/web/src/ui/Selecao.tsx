import type { SelectHTMLAttributes } from 'react';

interface Props extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'id'> {
  id: string;
  rotulo: string;
  opcoes: { valor: string; rotulo: string }[];
  vazio?: string;
  grupo?: string;
}

/** Lista de opções com rótulo visível (par do `Campo`). */
export function Selecao({ id, rotulo, opcoes, vazio, grupo, ...resto }: Props) {
  return (
    <div className={`mn-form-group${grupo ? ` ${grupo}` : ''}`}>
      <label className="mn-label" htmlFor={id}>
        {rotulo}
      </label>
      <select id={id} className="mn-select" {...resto}>
        {vazio ? <option value="">{vazio}</option> : null}
        {opcoes.map((o) => (
          <option key={o.valor} value={o.valor}>
            {o.rotulo}
          </option>
        ))}
      </select>
    </div>
  );
}
