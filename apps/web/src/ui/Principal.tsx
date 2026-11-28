import type { ReactNode } from 'react';

/** Área principal da página; o `id` é o destino do link "Pular para o conteúdo". */
export function Principal({ children }: { children: ReactNode }) {
  return <main id="conteudo">{children}</main>;
}
