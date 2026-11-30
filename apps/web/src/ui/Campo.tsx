import type { InputHTMLAttributes, Ref } from 'react';

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  id: string;
  rotulo: string;
  ajuda?: string;
  /** Classe extra do grupo (largura): `mn-col-6`, `is-wide`… */
  grupo?: string;
  ref?: Ref<HTMLInputElement>;
}

/** Campo com rótulo visível e ajuda ligada por `aria-describedby` (eMAG / WCAG 2.2 AA). */
export function Campo({ id, rotulo, ajuda, grupo, ...resto }: Props) {
  return (
    <div className={`mn-form-group${grupo ? ` ${grupo}` : ''}`}>
      <label className="mn-label" htmlFor={id}>
        {rotulo}
      </label>
      <input
        id={id}
        className="mn-input"
        aria-describedby={ajuda ? `${id}-ajuda` : undefined}
        {...resto}
      />
      {ajuda ? (
        <p id={`${id}-ajuda`} className="mn-form-hint">
          {ajuda}
        </p>
      ) : null}
    </div>
  );
}
