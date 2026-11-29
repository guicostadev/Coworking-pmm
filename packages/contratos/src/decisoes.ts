import { z } from 'zod';
import { dataIsoSchema } from './coworking.js';

export const CODIGOS_ERRO_US5 = [
  'CAMPOS_OBRIGATORIOS_DA_DECISAO',
  'SUSPENSAO_FORA_DO_INTERVALO',
  'DECISAO_NAO_E_DESCREDENCIAMENTO',
  'RECURSO_JA_REGISTRADO',
  'RECURSO_NAO_ENCONTRADO',
  'RECURSO_JA_JULGADO',
  'AUTORIZACAO_REVOGADA',
] as const;

export const TIPOS_DECISAO = [
  'ADVERTENCIA',
  'SUSPENSAO',
  'DESCREDENCIAMENTO',
  'REVOGACAO',
] as const;
export type TipoDecisaoEntrada = (typeof TIPOS_DECISAO)[number];

export const SUSPENSAO_MINIMA_DIAS = 5;
export const SUSPENSAO_MAXIMA_DIAS = 30;
/** Prazo de recurso do descredenciamento: 10 dias úteis (art. 24, § 14). */
export const PRAZO_RECURSO_DIAS_UTEIS = 10;

/**
 * Entrada de uma decisão. Os campos obrigatórios do regimento (processo SEI, autoridade, data e
 * fundamentação) são conferidos na API para devolver `CAMPOS_OBRIGATORIOS_DA_DECISAO` com a lista
 * do que falta, por isso aqui são opcionais; aqui só se confere o tipo de cada um.
 */
export const decisaoSchema = z.object({
  tipo: z.enum(TIPOS_DECISAO),
  alvo: z
    .object({
      indicacaoId: z.string().min(1).optional(),
      autorizacaoId: z.string().min(1).optional(),
    })
    .default({}),
  processoSei: z.string().trim().max(30).optional(),
  autoridade: z.string().trim().max(120).optional(),
  dataDecisao: dataIsoSchema.optional(),
  fundamentacao: z.string().trim().max(1000).optional(),
  efeitoInicio: dataIsoSchema.optional(),
  suspensaoDias: z.number().int().optional(),
  intimacaoEm: dataIsoSchema.optional(),
});
export type DecisaoEntrada = z.infer<typeof decisaoSchema>;

export const recursoSchema = z.object({
  processoSei: z.string().trim().min(1, 'Informe o processo SEI do recurso.').max(30),
  protocoladoEm: dataIsoSchema,
});
export type RecursoEntrada = z.infer<typeof recursoSchema>;

export const resultadoRecursoSchema = z.object({
  resultado: z.enum(['PROVIDO', 'NAO_PROVIDO']),
  dataDecisao: dataIsoSchema,
  fundamentacao: z.string().trim().min(1, 'Informe a fundamentação.').max(1000),
  autoridade: z.string().trim().min(1).max(120).optional(),
});
export type ResultadoRecursoEntrada = z.infer<typeof resultadoRecursoSchema>;

export const consultaDecisoesSchema = z
  .object({
    pessoaId: z.string().min(1).optional(),
    autorizacaoId: z.string().min(1).optional(),
  })
  .refine((c) => c.pessoaId || c.autorizacaoId, 'Informe pessoaId ou autorizacaoId.');
