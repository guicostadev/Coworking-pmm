'use client';

import { useEffect, useState } from 'react';
import { Icone } from '../ui/Icone';

const CHAVE = 'mn-theme'; // a mesma chave do bundle do DS PMM

/** Alterna entre tema claro e escuro e lembra a escolha (DS PMM, atributo `data-theme` no <html>). */
export function AlternarTema() {
  const [escuro, setEscuro] = useState(false);

  useEffect(() => {
    try {
      const salvo = localStorage.getItem(CHAVE);
      if (salvo === 'dark' || salvo === 'light')
        document.documentElement.setAttribute('data-theme', salvo);
    } catch {
      /* armazenamento indisponível: vale só nesta visita */
    }
    setEscuro(document.documentElement.getAttribute('data-theme') === 'dark');
  }, []);

  function alternar() {
    const novo = escuro ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', novo);
    try {
      localStorage.setItem(CHAVE, novo);
    } catch {
      /* idem */
    }
    setEscuro(!escuro);
  }

  return (
    <button
      type="button"
      className="mn-btn mn-btn-outline mn-btn-icon"
      aria-pressed={escuro}
      aria-label="Tema escuro"
      title="Alternar tema escuro"
      onClick={alternar}
    >
      <Icone nome="moon" tamanho={18} />
    </button>
  );
}
