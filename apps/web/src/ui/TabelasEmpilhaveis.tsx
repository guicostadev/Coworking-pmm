'use client';

import { useEffect } from 'react';

/**
 * O DS empilha a tabela no celular (`mn-table-stack`) mostrando o rótulo da coluna em cada célula
 * (`data-label`). Para que toda tabela do painel faça isso sem repetir o rótulo em cada `<td>`, esta
 * peça marca as tabelas e copia o texto do cabeçalho para as células, também as que surgem depois.
 */
export function TabelasEmpilhaveis() {
  useEffect(() => {
    const marcar = () => {
      document.querySelectorAll<HTMLElement>('.mn-table-wrap').forEach((envoltorio) => {
        envoltorio.classList.add('mn-table-stack');
        envoltorio.querySelectorAll('table').forEach((tabela) => {
          const rotulos = Array.from(tabela.querySelectorAll('thead th')).map(
            (th) =>
              th.querySelector('.mn-visually-hidden')?.textContent?.trim() ??
              th.textContent?.trim() ??
              '',
          );
          tabela.querySelectorAll('tbody tr').forEach((linha) => {
            Array.from(linha.children).forEach((celula, i) => {
              if (celula.tagName === 'TD' && !celula.hasAttribute('data-label') && rotulos[i]) {
                celula.setAttribute('data-label', rotulos[i]!);
              }
            });
          });
        });
      });
    };
    marcar();
    const observador = new MutationObserver(marcar);
    observador.observe(document.body, { childList: true, subtree: true });
    return () => observador.disconnect();
  }, []);
  return null;
}
