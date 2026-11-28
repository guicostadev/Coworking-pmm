import { z } from 'zod';

export const SENHA_MINIMA = 12;
export const SENHA_MAXIMA = 128;

/** Nome de usuário: letras, números, ponto e sublinhado (regra do Better Auth), 3 a 60 caracteres. */
export const usuarioSchema = z
  .string()
  .trim()
  .min(3, 'O usuário deve ter ao menos 3 caracteres.')
  .max(60)
  .regex(/^[A-Za-z0-9_.]+$/, 'Use apenas letras, números, ponto e sublinhado.');

/** Entrada do login da equipe: usuário e senha do próprio sistema (FR-033). */
export const entradaLoginSchema = z.object({
  usuario: z.string().min(1).max(60),
  senha: z.string().min(1).max(SENHA_MAXIMA),
});
export type EntradaLogin = z.infer<typeof entradaLoginSchema>;

/** Troca de senha, inclusive a obrigatória da senha provisória. */
export const trocaSenhaSchema = z.object({
  senhaAtual: z.string().min(1).max(SENHA_MAXIMA),
  novaSenha: z
    .string()
    .min(SENHA_MINIMA, `A senha deve ter ao menos ${SENHA_MINIMA} caracteres.`)
    .max(SENHA_MAXIMA),
});
export type TrocaSenha = z.infer<typeof trocaSenhaSchema>;
