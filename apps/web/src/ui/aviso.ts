const CHAVE = 'coworking:aviso';

/** Guarda a mensagem de sucesso para a próxima tela (a listagem) mostrar uma única vez. */
export function guardarAviso(mensagem: string): void {
  try {
    sessionStorage.setItem(CHAVE, mensagem);
  } catch {
    // Sem armazenamento da sessão, a listagem simplesmente não mostra o aviso.
  }
}

/** Lê e apaga a mensagem guardada por `guardarAviso`. */
export function consumirAviso(): string | null {
  try {
    const mensagem = sessionStorage.getItem(CHAVE);
    if (mensagem) sessionStorage.removeItem(CHAVE);
    return mensagem;
  } catch {
    return null;
  }
}
