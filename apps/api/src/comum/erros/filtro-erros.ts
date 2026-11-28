import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';

const CODIGO_POR_STATUS: Record<number, string> = {
  400: 'ENTRADA_INVALIDA',
  401: 'NAO_AUTENTICADO',
  403: 'SEM_PERMISSAO',
  404: 'NAO_ENCONTRADO',
  409: 'CONFLITO_CONCORRENCIA',
  429: 'LIMITE_DE_TENTATIVAS',
};

const MENSAGEM_POR_STATUS: Record<number, string> = {
  400: 'Os dados enviados são inválidos.',
  401: 'É preciso entrar para continuar.',
  403: 'Você não tem permissão para esta ação.',
  404: 'Não encontrado.',
  409: 'A operação conflita com o estado atual.',
  429: 'Muitas tentativas. Tente novamente mais tarde.',
};

/** Todo erro sai no formato padrão, em português e sem dados pessoais (constituição, V). */
@Catch()
export class FiltroDeErros implements ExceptionFilter {
  private readonly log = new Logger(FiltroDeErros.name);

  catch(erro: unknown, host: ArgumentsHost): void {
    const res = host.switchToHttp().getResponse<Response>();
    if (erro instanceof HttpException) {
      const status = erro.getStatus();
      const corpo = erro.getResponse();
      const detalhe =
        typeof corpo === 'object' && corpo !== null ? (corpo as Record<string, unknown>) : {};
      // `message`, `error` e `statusCode` são os campos padrão do Nest; o formato da API os substitui.
      const { codigo, mensagem, campos, ...restantes } = detalhe;
      const extras = Object.fromEntries(
        Object.entries(restantes).filter(([k]) => !['message', 'error', 'statusCode'].includes(k)),
      );
      res.status(status).json({
        erro: {
          codigo: typeof codigo === 'string' ? codigo : (CODIGO_POR_STATUS[status] ?? 'ERRO'),
          mensagem:
            typeof mensagem === 'string'
              ? mensagem
              : (MENSAGEM_POR_STATUS[status] ?? 'Não foi possível concluir a operação.'),
          ...(campos ? { campos } : {}),
          ...extras,
        },
      });
      return;
    }
    // Erro inesperado: registra só o tipo, nunca a mensagem (pode conter dados do banco).
    this.log.error(`Erro não tratado: ${erro instanceof Error ? erro.name : typeof erro}`);
    res.status(500).json({
      erro: { codigo: 'ERRO_INTERNO', mensagem: 'Não foi possível concluir a operação.' },
    });
  }
}
