import { z } from 'zod';
import { dataIsoSchema } from './coworking.js';
import { paginacaoQuerySchema } from './paginacao.js';

export const CODIGOS_ERRO_US8 = [
  'IMAGEM_JA_AUTORIZADA',
  'IMAGEM_NAO_AUTORIZADA',
  'PROTOCOLO_DUPLICADO',
  'REQUISICAO_INVALIDA',
  'PESSOA_ANONIMIZADA',
] as const;

export const autorizacaoImagemSchema = z.object({ data: dataIsoSchema });
export type AutorizacaoImagemEntrada = z.infer<typeof autorizacaoImagemSchema>;

export const TIPOS_REQUISICAO_DADOS = ['ACESSO', 'CORRECAO', 'PORTABILIDADE', 'TERCEIRO'] as const;
export type TipoRequisicaoDados = (typeof TIPOS_REQUISICAO_DADOS)[number];

export const novaRequisicaoSchema = z.object({
  pessoaId: z.string().min(1),
  tipo: z.enum(TIPOS_REQUISICAO_DADOS),
  protocolo: z.string().trim().min(3, 'Informe o número do protocolo.').max(60),
  solicitante: z.string().trim().min(3, 'Informe quem solicitou.').max(150),
});
export type NovaRequisicao = z.infer<typeof novaRequisicaoSchema>;

export const exportacaoQuerySchema = z.object({ requisicao: z.string().min(1).max(36) });

export const TIPOS_RETENCAO = [
  'CADASTRO_RECUSADO_OU_INCOMPLETO',
  'MENOR_AGUARDANDO_TERMO',
  'TERMO_RESPONSAVEL',
  'FOTO_ROSTO',
  'LOG_AUDITORIA',
] as const;
export type TipoRetencao = (typeof TIPOS_RETENCAO)[number];
export const tipoRetencaoSchema = z.enum(TIPOS_RETENCAO);

export const regraRetencaoSchema = z.object({
  prazoDias: z.number().int().min(1, 'O prazo deve ser de ao menos 1 dia.').max(36500),
  referencia: z.string().trim().min(1, 'Informe a referência.').max(255),
});
export type RegraRetencaoEntrada = z.infer<typeof regraRetencaoSchema>;

export const consultaSemImagemSchema = paginacaoQuerySchema;

export const consultaRequisicoesSchema = z.object({ pessoaId: z.string().min(1) });
