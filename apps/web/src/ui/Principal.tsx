import type { ReactNode } from 'react';

/** Área principal da página; o `id` é o destino do link "Pular para o conteúdo". */
export function Principal({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <main id="conteudo" className={className}>
      {children}
    </main>
  );
}
