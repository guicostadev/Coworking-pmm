import type { InputHTMLAttributes } from 'react';

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  id: string;
  rotulo: string;
  ajuda?: string;
}

/** Campo com rótulo visível e ajuda ligada por `aria-describedby` (eMAG / WCAG 2.2 AA). */
export function Campo({ id, rotulo, ajuda, ...resto }: Props) {
  return (
    <div className="campo">
      <label htmlFor={id}>{rotulo}</label>
      {ajuda ? (
        <p id={`${id}-ajuda`} className="campo-ajuda">
          {ajuda}
        </p>
      ) : null}
      <input id={id} aria-describedby={ajuda ? `${id}-ajuda` : undefined} {...resto} />
    </div>
  );
}
