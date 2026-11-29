import type { ReactNode } from 'react';

/** Aviso de erro do DS PMM, anunciado por leitores de tela (`role="alert"`). */
export function Alerta({ children }: { children: ReactNode }) {
  return (
    <div role="alert" className="mn-alert mn-alert-danger">
      <div className="mn-alert-body">{children}</div>
    </div>
  );
}
