import type { Metadata } from 'next';
import Script from 'next/script';
import type { ReactNode } from 'react';
// Ordem oficial do pacote: fontes, tokens, componentes e (opcional) simbologia.
import '../src/ui/ds-pmm/css/fonts.css';
import '../src/ui/fonts/made-tommy.css'; // Made Tommy com arquivos (depois do fonts.css do pacote, que só usa local())
import '../src/ui/ds-pmm/tokens/tokens.css';
import '../src/ui/ds-pmm/css/maringa-ds.css';
import '../src/ui/ds-pmm/css/maringa-ds-simbologia.css';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Coworking Impulso Maringá', template: '%s — Coworking Impulso Maringá' },
  description: 'Gestão do Espaço Coworking Público Impulso Maringá',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // O DS PMM grava `data-theme` no <html> no navegador; sem suppressHydrationWarning o React reclama.
    <html lang="pt-BR" suppressHydrationWarning>
      <body>
        <a className="mn-skip-link" href="#conteudo">
          Pular para o conteúdo
        </a>
        {children}
        <Script src="/ds-pmm/js/maringa-ds.js" strategy="afterInteractive" />
      </body>
    </html>
  );
}
