import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { modoMvp } from '../../../src/painel/recursos';

export const dynamic = 'force-dynamic';

/** Fora do MVP: com `MVP` ligado (padrão) estas telas não existem. */
export default function Layout({ children }: { children: ReactNode }) {
  if (modoMvp()) notFound();
  return children;
}
