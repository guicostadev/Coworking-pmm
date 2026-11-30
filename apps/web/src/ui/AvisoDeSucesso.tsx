'use client';

import { useEffect, useState } from 'react';
import { consumirAviso } from './aviso';

/** Alerta de sucesso do DS. Sem `mensagem`, mostra a que o formulário deixou ao voltar para a listagem. */
export function AvisoDeSucesso({ mensagem }: { mensagem?: string | null }) {
  const [guardada, setGuardada] = useState<string | null>(null);
  useEffect(() => {
    setGuardada(consumirAviso());
  }, []);
  const texto = mensagem ?? guardada;
  if (!texto) return null;
  return (
    <div role="status" className="mn-alert mn-alert-success">
      <div className="mn-alert-body">{texto}</div>
    </div>
  );
}
