import { z } from 'zod';
import { normalizarDocumento } from './documentos.js';
import { dataIsoSchema } from './coworking.js';

export const CODIGOS_ERRO_US2 = [
  'CPF_INVALIDO',
  'CPF_JA_CADASTRADO',
  'EMAIL_JA_CADASTRADO',
  'CNPJ_INVALIDO',
  'CNPJ_JA_CADASTRADO',
  'NASCIMENTO_INVALIDO',
  'PESSOA_NAO_E_MENOR',
  'TERMO_JA_REGISTRADO',
  'JA_VINCULADA',
  'VINCULO_ENCERRADO',
  'FICHA_COMPLETA_SEM_PERMISSAO',
] as const;

export const PERFIS_PESSOA = [
  'EMPREENDEDOR',
  'STARTUP',
  'AUTONOMO',
  'ESTUDANTE',
  'PESQUISADOR',
  'AGENTE_INOVACAO',
  'ALUNO_ACAO',
  'REPRESENTANTE_INSTITUICAO',
] as const;
export const perfilPessoaSchema = z.enum(PERFIS_PESSOA);
export type PerfilPessoaValor = z.infer<typeof perfilPessoaSchema>;

/** Texto opcional: vazio vira ausente (formulário multipart manda `""` em campo não preenchido). */
const opcional = (max: number) =>
  z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
    z.string().trim().max(max).optional(),
  );

/** CPF e CNPJ só normalizados aqui; a API confere o dígito verificador e responde `CPF_INVALIDO` / `CNPJ_INVALIDO`. */
const documentoBruto = z.string().min(1).transform(normalizarDocumento);
const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Informe um e-mail válido.');
const telefoneSchema = z
  .string()
  .transform((v) => v.replace(/\D/g, ''))
  .refine((v) => v.length === 10 || v.length === 11, 'Informe o telefone com DDD.');

export const novaPessoaSchema = z.object({
  nomeCompleto: z.string().trim().min(3).max(150),
  nomeSocial: opcional(150),
  cpf: documentoBruto,
  nascimento: dataIsoSchema,
  email: emailSchema,
  telefone: telefoneSchema,
  perfil: perfilPessoaSchema,
  projetoNome: opcional(120),
  projetoDescricao: opcional(500),
});
export type NovaPessoa = z.infer<typeof novaPessoaSchema>;

/** O CPF identifica a pessoa e não muda; os demais campos podem ser corrigidos. */
export const atualizarPessoaSchema = novaPessoaSchema.omit({ cpf: true }).partial();
export type AtualizarPessoa = z.infer<typeof atualizarPessoaSchema>;

export const buscaPorCpfSchema = z.object({ cpf: documentoBruto });

export const termoResponsavelSchema = z.object({
  responsavelNome: z.string().trim().min(3).max(150),
  responsavelCpf: documentoBruto,
  parentesco: z.string().trim().min(2).max(40),
});
export type TermoResponsavelEntrada = z.infer<typeof termoResponsavelSchema>;

export const TIPOS_ORGANIZACAO = ['EMPRESA', 'STARTUP', 'INSTITUICAO'] as const;
export const novaOrganizacaoSchema = z.object({
  tipo: z.enum(TIPOS_ORGANIZACAO),
  cnpj: documentoBruto,
  razaoSocial: z.string().trim().min(2).max(150),
  nomeFantasia: opcional(150),
  email: z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
    emailSchema.optional(),
  ),
  telefone: opcional(30),
  projetoNome: opcional(120),
  projetoDescricao: opcional(500),
});
export type NovaOrganizacao = z.infer<typeof novaOrganizacaoSchema>;
export const atualizarOrganizacaoSchema = novaOrganizacaoSchema.omit({ cnpj: true }).partial();
export type AtualizarOrganizacao = z.infer<typeof atualizarOrganizacaoSchema>;

export const novoVinculoSchema = z.object({
  pessoaId: z.string().min(1),
  papel: z.enum(['RESPONSAVEL', 'INTEGRANTE']),
  /** Data de início; sem ela vale hoje. */
  data: dataIsoSchema.optional(),
});
export type NovoVinculo = z.infer<typeof novoVinculoSchema>;

export const desligamentoSchema = z.object({ data: dataIsoSchema.optional() });
export type Desligamento = z.infer<typeof desligamentoSchema>;

/** Parâmetros de `GET /pessoas` e `GET /organizacoes`. */
export const consultaBuscaSchema = z.object({
  busca: z.string().trim().max(150).optional(),
  perfil: perfilPessoaSchema.optional(),
  pagina: z.coerce.number().int().min(1).default(1),
  tamanho: z.coerce.number().int().min(1).max(100).default(20),
});
export type ConsultaBusca = z.infer<typeof consultaBuscaSchema>;

/** Códigos de situação de acesso aceitos no filtro da busca de pessoas (FR-012). */
export const SITUACOES_ACESSO = [
  'SEM_AUTORIZACAO',
  'AGUARDANDO_TERMO_RESPONSAVEL',
  'CADASTRO_ANONIMIZADO',
  'AGUARDANDO_APROVACAO',
  'RECUSADA',
  'RETIRADA',
  'REVOGADA',
  'DESCREDENCIADA',
  'ENCERRADA',
  'AGUARDANDO_ACEITE',
  'AGUARDANDO_APROVACAO_GESTOR',
  'AGUARDANDO_INICIO',
  'SUSPENSA',
  'ATIVA',
] as const;

/** Parâmetros de `GET /pessoas`: busca, perfil e filtros por situação de acesso, edital e modalidade. */
export const consultaPessoasSchema = consultaBuscaSchema.extend({
  /** Situação exata (ex.: `AGUARDANDO_ACEITE`). */
  situacao: z.enum(SITUACOES_ACESSO).optional(),
  /** Atalho: só quem pode entrar ou só quem não pode. */
  acesso: z.enum(['LIBERADO', 'SEM_ACESSO']).optional(),
  editalId: z.string().min(1).optional(),
  modalidadeId: z.string().min(1).optional(),
});
export type ConsultaPessoas = z.infer<typeof consultaPessoasSchema>;

/** Parâmetro `?ficha=completa` das fichas de pessoa e de organização. */
export const fichaSchema = z.enum(['completa']).optional();
