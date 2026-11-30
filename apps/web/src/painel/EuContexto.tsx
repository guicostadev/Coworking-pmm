'use client';

import { createContext, useContext } from 'react';
import type { Permissao } from '@coworking/contratos';
import type { Eu } from '../api-cliente/auth';

const Contexto = createContext<Eu | null>(null);
export const ProvedorDeEu = Contexto.Provider;

/** Quem está no painel; só serve para esconder o que a pessoa não pode usar (a API confere de novo). */
export function useEu(): Eu {
  const eu = useContext(Contexto);
  if (!eu) throw new Error('useEu fora do painel');
  return eu;
}
export const podeUsar = (eu: Eu, permissao: Permissao) => eu.permissoes.includes(permissao);
