import { erroSchema, type ErroApi } from '@coworking/contratos';

export class ErroDaApi extends Error {
  constructor(
    readonly status: number,
    readonly detalhe: ErroApi['erro'],
  ) {
    super(detalhe.mensagem);
  }
}

/** Cliente HTTP mínimo; o cookie de sessão HttpOnly segue junto (mesmo domínio, `/api`). */
export async function chamarApi<T>(caminho: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`/api/v1${caminho}`, {
    ...init,
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...init.headers },
  });
  if (!res.ok) {
    const corpo: unknown = await res.json().catch(() => null);
    const erro = erroSchema.safeParse(corpo);
    throw new ErroDaApi(
      res.status,
      erro.success
        ? erro.data.erro
        : { codigo: 'ERRO_INTERNO', mensagem: 'Não foi possível concluir a operação.' },
    );
  }
  return (await res.json()) as T;
}
