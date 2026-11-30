import { z } from 'zod';

/** Códigos de erro comuns da API (contracts/api-rest.md). Cada feature acrescenta os seus. */
export const CODIGOS_ERRO_COMUNS = [
  'ENTRADA_INVALIDA',
  'NAO_AUTENTICADO',
  'SEM_PERMISSAO',
  'NAO_ENCONTRADO',
  'CONFLITO_CONCORRENCIA',
  'LIMITE_DE_TENTATIVAS',
  'ERRO_INTERNO',
] as const;

export type CodigoErroComum = (typeof CODIGOS_ERRO_COMUNS)[number];

/** Formato padrão de erro: mensagens em pt-BR, sem CPF, nascimento ou telefone. */
export const erroSchema = z.object({
  erro: z.object({
    codigo: z.string(),
    mensagem: z.string(),
    campos: z.record(z.string(), z.string()).optional(),
    /** Em `CPF_JA_CADASTRADO` (409): a pessoa que já existe, para abrir o cadastro. */
    pessoaId: z.string().optional(),
  }),
});

export type ErroApi = z.infer<typeof erroSchema>;
