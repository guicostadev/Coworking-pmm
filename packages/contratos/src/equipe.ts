import { z } from 'zod';
import { usuarioSchema } from './autenticacao.js';
import { dataIsoSchema } from './coworking.js';
import { paginacaoQuerySchema } from './paginacao.js';
import { PERMISSOES } from './permissoes.js';

export const CODIGOS_ERRO_US6 = [
  'USUARIO_DUPLICADO',
  'EMAIL_DUPLICADO',
  'PERFIL_INEXISTENTE',
  'ULTIMO_ADMINISTRADOR',
  'ULTIMO_AUTORIZADOR',
  'ADMIN_SEM_GERIR_PERFIS',
  'NOME_DUPLICADO',
  'PERFIL_DO_SISTEMA_NAO_RENOMEAVEL',
] as const;

const idSchema = z.string().min(1);

export const novoServidorSchema = z.object({
  usuario: usuarioSchema,
  nome: z.string().trim().min(3, 'Informe o nome completo.').max(150),
  email: z.string().trim().toLowerCase().email('E-mail inválido.').max(254),
  /** Ids dos perfis; ao menos um. */
  perfis: z.array(idSchema).min(1, 'Informe ao menos um perfil.').max(20),
});
export type NovoServidor = z.infer<typeof novoServidorSchema>;

export const perfisDoServidorSchema = z.object({
  perfis: z.array(idSchema).min(1, 'Informe ao menos um perfil.').max(20),
});
export type PerfisDoServidor = z.infer<typeof perfisDoServidorSchema>;

export const perfilEntradaSchema = z.object({
  nome: z.string().trim().min(2, 'Informe o nome do perfil.').max(60),
  permissoes: z.array(z.enum(PERMISSOES)).max(PERMISSOES.length),
});
export type PerfilEntrada = z.infer<typeof perfilEntradaSchema>;

/** Consulta ao log de auditoria (FR-039): filtros opcionais, do mais recente ao mais antigo. */
export const consultaAuditoriaSchema = paginacaoQuerySchema.extend({
  servidorId: z.string().min(1).optional(),
  acao: z.string().trim().min(1).max(60).optional(),
  entidade: z.string().trim().min(1).max(40).optional(),
  entidadeId: z.string().min(1).max(36).optional(),
  de: dataIsoSchema.optional(),
  ate: dataIsoSchema.optional(),
});
export type ConsultaAuditoria = z.infer<typeof consultaAuditoriaSchema>;
