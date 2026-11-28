import { z } from 'zod';

/** Horário `HH:MM` (24 h). Comparar como texto equivale a comparar como hora. */
export const horaSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use o formato HH:MM.');
export const dataIsoSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use o formato AAAA-MM-DD.');
const diaSemanaSchema = z.number().int().min(0).max(6);

export const CODIGOS_ERRO_US1 = [
  'TURNOS_SOBREPOSTOS',
  'FIM_ANTES_INICIO',
  'MOTIVO_OBRIGATORIO',
  'NOME_DUPLICADO',
  'CAPACIDADE_INVALIDA',
  'DATA_DUPLICADA',
  'EDITAL_DUPLICADO',
  'VIGENCIA_INVALIDA',
  'CARGA_INCOMPATIVEL_COM_FUNCIONAMENTO',
  'VAGAS_EXCEDEM_EDITAL',
  'ORGANIZACAO_NAO_E_INSTITUICAO',
  'HORARIO_FORA_DO_FUNCIONAMENTO',
  'VERSAO_DUPLICADA',
] as const;

// ── Funcionamento ──
export const turnoSchema = z.object({
  diaSemana: diaSemanaSchema,
  nome: z.string().trim().min(1).max(40),
  inicio: horaSchema,
  fim: horaSchema,
  exigeReserva: z.boolean().default(false),
});
export type TurnoEntrada = z.infer<typeof turnoSchema>;

export const novaConfiguracaoSchema = z.object({
  vigenteDesde: dataIsoSchema,
  observacao: z.string().trim().max(255).optional(),
  turnos: z.array(turnoSchema).min(1),
});
export type NovaConfiguracao = z.infer<typeof novaConfiguracaoSchema>;

export const excecaoDataSchema = z.object({
  data: dataIsoSchema,
  espacoId: z.string().uuid().nullish(),
  tipo: z.enum(['FECHADO', 'HORARIO_ESPECIAL']),
  inicio: horaSchema.nullish(),
  fim: horaSchema.nullish(),
  motivo: z.string().trim().max(255).default(''),
});
export type ExcecaoDataEntrada = z.infer<typeof excecaoDataSchema>;

export const espacoSchema = z.object({
  nome: z.string().trim().min(1).max(80),
  capacidade: z.number().int(),
  ativo: z.boolean().default(true),
});
export type EspacoEntrada = z.infer<typeof espacoSchema>;

export const feriadoSchema = z.object({
  data: dataIsoSchema,
  descricao: z.string().trim().min(1).max(120),
  abrangencia: z.enum(['NACIONAL', 'ESTADUAL', 'MUNICIPAL', 'PONTO_FACULTATIVO']),
});
export type FeriadoEntrada = z.infer<typeof feriadoSchema>;

// ── Programas, editais, modalidades ──
export const programaSchema = z.object({
  nome: z.string().trim().min(1).max(120),
  descricao: z.string().trim().max(2000).nullish(),
  ativo: z.boolean().default(true),
});
export type ProgramaEntrada = z.infer<typeof programaSchema>;

export const editalSchema = z.object({
  programaId: z.string().uuid(),
  numero: z.string().trim().min(1).max(20),
  ano: z.number().int().min(2000).max(2100),
  link: z.string().trim().url().max(500).nullish(),
  vigenciaInicio: dataIsoSchema,
  vigenciaFim: dataIsoSchema,
  vagasTotal: z.number().int().min(0).max(1000),
  vigenciaPadraoMeses: z.number().int().min(1).max(60).default(6),
  permiteRenovacao: z.boolean().default(true),
  exigePjRenovacaoPf: z.boolean().default(false),
  idadeMinima: z.number().int().min(0).max(120).default(0),
  aceitaMenores: z.boolean().default(false),
});
export type EditalEntrada = z.infer<typeof editalSchema>;

export const modalidadeSchema = z.object({
  nome: z.string().trim().min(1).max(80),
  frequenciaMinDias: z.number().int().min(1).max(7),
  cargaHorariaSemanalMin: z
    .number()
    .int()
    .min(1)
    .max(7 * 24 * 60),
  turnos: z.array(z.string().trim().min(1).max(40)).min(1),
  vagas: z.number().int().min(0).max(1000),
});
export type ModalidadeEntrada = z.infer<typeof modalidadeSchema>;

// ── Ações ──
export const acaoSchema = z.object({
  nome: z.string().trim().min(1).max(120),
  organizacaoId: z.string().uuid(),
  programaId: z.string().uuid().nullish(),
  periodoInicio: dataIsoSchema,
  periodoFim: dataIsoSchema,
  horarios: z
    .array(z.object({ diaSemana: diaSemanaSchema, turno: z.string().trim().min(1) }))
    .min(1),
  vagas: z.number().int().min(0).max(1000),
});
export type AcaoEntrada = z.infer<typeof acaoSchema>;

// ── Documentos normativos ──
export const documentoNormativoSchema = z.object({
  tipo: z.enum(['REGIMENTO', 'TERMO_AUTORIZACAO']),
  identificacao: z.string().trim().min(1).max(120),
  versao: z.string().trim().min(1).max(20),
  vigenteDesde: dataIsoSchema,
  link: z.string().trim().url().max(500).nullish(),
  texto: z.string().min(1).max(200_000),
});
export type DocumentoNormativoEntrada = z.infer<typeof documentoNormativoSchema>;

/** Minutos de um `HH:MM`. */
export function minutosDe(hora: string): number {
  const [h, m] = hora.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}
