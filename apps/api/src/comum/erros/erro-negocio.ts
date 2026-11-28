import { HttpException } from '@nestjs/common';

/** Erro previsto da API, no formato `{ erro: { codigo, mensagem, campos } }` (contracts/api-rest.md). */
export class ErroNegocio extends HttpException {
  constructor(
    status: number,
    readonly codigo: string,
    mensagem: string,
    readonly extras: Record<string, unknown> = {},
    readonly campos?: Record<string, string>,
  ) {
    super({ codigo, mensagem, ...extras, campos }, status);
  }
}
