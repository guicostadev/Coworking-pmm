import type { InputHTMLAttributes, Ref } from 'react';

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  id: string;
  rotulo: string;
  ajuda?: string;
  ref?: Ref<HTMLInputElement>;
}

/** Campo com rótulo visível e ajuda ligada por `aria-describedby` (eMAG / WCAG 2.2 AA). */
export function Campo({ id, rotulo, ajuda, ...resto }: Props) {
  return (
    <div className="mn-form-group">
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
