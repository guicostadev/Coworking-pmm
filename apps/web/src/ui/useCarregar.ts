'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { mensagemDeErro } from '../api-cliente';

/** Carrega dados ao abrir a tela e permite recarregar depois de uma alteração. */
export function useCarregar<T>(buscar: () => Promise<T>) {
  const [dados, setDados] = useState<T | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  // Sempre a versão mais recente de `buscar` (ela pode depender de um filtro na tela).
  const buscarAtual = useRef(buscar);
  useEffect(() => {
    buscarAtual.current = buscar;
  });

  const recarregar = useCallback(async () => {
    try {
      setDados(await buscarAtual.current());
      setErro(null);
    } catch (e) {
      setErro(mensagemDeErro(e));
    }
  }, []);

  useEffect(() => {
    void recarregar();
  }, [recarregar]);

  return { dados, erro, recarregar };
}
