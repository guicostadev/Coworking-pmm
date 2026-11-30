import { erroSchema, type ErroApi } from '@coworking/contratos';

export class ErroDaApi extends Error {
  constructor(
    readonly status: number,
    readonly detalhe: ErroApi['erro'],
  ) {
    super(detalhe.mensagem);
  }
}

/** Cabeçalho que a API exige em quem altera dados com cookie de sessão (proteção CSRF). */
export const CABECALHO_CSRF = 'X-Coworking-CSRF';

/** Cliente HTTP mínimo; o cookie de sessão HttpOnly segue junto (mesmo domínio, `/api`). */
export async function chamarApi<T>(caminho: string, init: RequestInit = {}): Promise<T> {
  const metodo = (init.method ?? 'GET').toUpperCase();
  // Com FormData o navegador monta o Content-Type (com o `boundary`); não pode ser fixado aqui.
  const ehFormulario = typeof FormData !== 'undefined' && init.body instanceof FormData;
  const res = await fetch(`/api/v1${caminho}`, {
    ...init,
    credentials: 'same-origin',
    headers: {
      ...(ehFormulario ? {} : { 'Content-Type': 'application/json' }),
      ...(metodo === 'GET' || metodo === 'HEAD' ? {} : { [CABECALHO_CSRF]: '1' }),
      ...init.headers,
    },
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
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

/** Mensagem pronta para mostrar à pessoa, sem vazar detalhes técnicos. */
export function mensagemDeErro(e: unknown): string {
  if (!(e instanceof ErroDaApi)) return 'Não foi possível concluir a operação.';
  // Erros de validação trazem uma mensagem por campo; mostra-as junto (sem dados pessoais).
  const campos = e.detalhe.campos ? Object.values(e.detalhe.campos) : [];
  return campos.length > 0 &&
    (e.detalhe.codigo === 'ENTRADA_INVALIDA' ||
      e.detalhe.codigo === 'CAMPOS_OBRIGATORIOS_DA_DECISAO')
    ? `${e.detalhe.mensagem} ${campos.join(' ')}`
    : e.detalhe.mensagem;
}
