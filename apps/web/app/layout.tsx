import type { Metadata } from 'next';
import Script from 'next/script';
import type { ReactNode } from 'react';
import '../src/ui/ds-pmm/tokens.css';
import '../src/ui/ds-pmm/fonts.css';
import '../src/ui/ds-pmm/bundle.css';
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
        <Script src="/ds-pmm/bundle.js" strategy="afterInteractive" />
      </body>
    </html>
  );
}
