import { z } from 'zod';
import { dataIsoSchema } from './coworking.js';
import { normalizarDocumento } from './documentos.js';

export const CODIGOS_ERRO_US3 = [
  'TITULAR_INVALIDO',
  'VINCULO_INVALIDO',
  'EDITAL_ENCERRADO',
  'ACAO_ENCERRADA',
  'VIGENCIA_INVALIDA',
  'MODALIDADE_DE_OUTRO_EDITAL',
  'PESSOA_JA_EM_AUTORIZACAO_VIGENTE',
  'PESSOA_JA_INDICADA',
  'PESSOA_AGUARDA_TERMO_RESPONSAVEL',
  'IDADE_ABAIXO_DO_MINIMO',
  'MENOR_NAO_ACEITO_NO_EDITAL',
  'PESSOA_NAO_VINCULADA_AO_TITULAR',
  'AUTORIZACAO_ENCERRADA',
  'INDICACAO_JA_DECIDIDA',
  'SEM_VAGAS',
  'INDICACAO_NAO_APROVADA',
  'ENVIO_EMAIL_FALHOU',
  'CODIGO_INVALIDO',
  'CODIGO_EXPIRADO',
  'TENTATIVAS_ESGOTADAS',
  'VERSAO_MUDOU',
  'RESPONSAVEL_LEGAL_OBRIGATORIO',
  'ACEITE_JA_REGISTRADO',
  'ACEITE_JA_DECIDIDO',
  'PROCESSO_SEI_INVALIDO',
  'EDITAL_NAO_PERMITE_RENOVACAO',
  'EDITAL_EXIGE_PJ',
  'AUTORIZACAO_JA_RENOVADA',
  'RENOVACAO_INVALIDA',
  'REVISAO_INVALIDA',
  'INDICACAO_NAO_SUBSTITUIVEL',
  'DESISTENCIA_INVALIDA',
] as const;

const idSchema = z.string().min(1);

/** Titular: exatamente uma pessoa ou uma organização. */
const titularSchema = z
  .object({ pessoaId: idSchema.optional(), organizacaoId: idSchema.optional() })
  .refine((t) => Number(Boolean(t.pessoaId)) + Number(Boolean(t.organizacaoId)) === 1, {
    message: 'Informe a pessoa ou a organização titular.',
  });

/** Vínculo: modalidade de edital ou ação de instituição. */
const vinculoSchema = z
  .object({
    editalId: idSchema.optional(),
    modalidadeId: idSchema.optional(),
    acaoId: idSchema.optional(),
  })
  .refine(
    (v) =>
      (Boolean(v.editalId) && Boolean(v.modalidadeId) && !v.acaoId) ||
      (Boolean(v.acaoId) && !v.editalId && !v.modalidadeId),
    { message: 'Informe edital e modalidade ou uma ação.' },
  );

export const novaAutorizacaoSchema = z.object({
  titular: titularSchema,
  vinculo: vinculoSchema,
  /** Sem início vale hoje; sem fim vale a vigência padrão do edital (ou o período da ação). */
  inicio: dataIsoSchema.optional(),
  fim: dataIsoSchema.optional(),
});
export type NovaAutorizacao = z.infer<typeof novaAutorizacaoSchema>;

export const novaIndicacaoSchema = z.object({ pessoaId: idSchema });
export type NovaIndicacao = z.infer<typeof novaIndicacaoSchema>;

export const decisaoIndicacaoSchema = z
  .object({
    decisao: z.enum(['APROVAR', 'RECUSAR']),
    motivo: z.string().trim().min(1).max(255).optional(),
  })
  .refine((d) => d.decisao === 'APROVAR' || Boolean(d.motivo), {
    message: 'Informe o motivo da recusa.',
    path: ['motivo'],
  });
export type DecisaoIndicacao = z.infer<typeof decisaoIndicacaoSchema>;

/** O CPF vai no corpo, nunca na URL. */
export const situacaoPorCpfSchema = z.object({
  cpf: z.string().min(1).transform(normalizarDocumento),
});
export type SituacaoPorCpf = z.infer<typeof situacaoPorCpfSchema>;

// ───────── Aceite do Regimento e do Termo (FR-020) ─────────

/** Código de 6 dígitos enviado por e-mail. */
export const confirmacaoAceiteTerminalSchema = z.object({
  codigo: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'O código tem 6 dígitos.'),
  /** Hash devolvido no início do aceite: prova que a pessoa leu as versões vigentes. */
  textoHash: z.string().trim().length(64),
  /** Obrigatório quando a pessoa é menor de 18 anos (aceite do responsável legal). */
  responsavelLegalConfirmou: z.boolean().optional(),
});
export type ConfirmacaoAceiteTerminal = z.infer<typeof confirmacaoAceiteTerminalSchema>;

/** O formato do número é conferido na API (`PROCESSO_SEI_INVALIDO`, 422). */
export const aceiteSeiSchema = z.object({ processoSei: z.string().trim().min(1).max(30) });
export type AceiteSei = z.infer<typeof aceiteSeiSchema>;

export const decisaoAceiteSchema = decisaoIndicacaoSchema;
export type DecisaoAceite = z.infer<typeof decisaoAceiteSchema>;

// ───────── US4: revisão, renovação, substituição e desistência (FR-023 a FR-027) ─────────
export const revisaoModalidadeSchema = z.object({
  modalidadeNovaId: idSchema,
  efeitoEm: dataIsoSchema,
  motivo: z.string().trim().min(1).max(255),
});
export type RevisaoModalidadeEntrada = z.infer<typeof revisaoModalidadeSchema>;

export const renovacaoSchema = z.object({
  novoFim: dataIsoSchema,
  /** Organização que passa a ser a titular quando o edital exige PJ na renovação de pessoa física. */
  titularPjId: idSchema.optional(),
});
export type RenovacaoEntrada = z.infer<typeof renovacaoSchema>;

export const substituicaoSchema = z.object({
  dataSaida: dataIsoSchema,
  pessoaEntraId: idSchema,
});
export type SubstituicaoEntrada = z.infer<typeof substituicaoSchema>;

export const desistenciaSchema = z.object({
  data: dataIsoSchema,
  motivo: z.string().trim().min(1).max(255),
});
export type DesistenciaEntrada = z.infer<typeof desistenciaSchema>;

export const consultaAVencerSchema = z.object({
  dias: z.coerce.number().int().min(1).max(365).default(30),
});
export type ConsultaAVencer = z.infer<typeof consultaAVencerSchema>;

/** `GET /autorizacoes`: lista paginada; `pendentes` mostra só as que têm indicação aguardando aprovação. */
export const consultaAutorizacoesSchema = z.object({
  pendentes: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  pagina: z.coerce.number().int().min(1).default(1),
  tamanho: z.coerce.number().int().min(1).max(100).default(20),
});
export type ConsultaAutorizacoes = z.infer<typeof consultaAutorizacoesSchema>;
