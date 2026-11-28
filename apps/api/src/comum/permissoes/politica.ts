import { SetMetadata } from '@nestjs/common';
import type { Permissao } from '@coworking/contratos';

export const POLITICA_PUBLICA = 'politica:publica';
export const POLITICA_AUTENTICADO = 'politica:autenticado';
export const POLITICA_PERMISSOES = 'politica:permissoes';

/** Rota sem login (ex.: saúde, entrar). Toda rota precisa declarar uma política: sem declaração, nega. */
export const Publico = () => SetMetadata(POLITICA_PUBLICA, true);

/** Rota para qualquer servidor autenticado (ex.: quem sou eu, trocar a senha). */
export const Autenticado = () => SetMetadata(POLITICA_AUTENTICADO, true);

/** Rota que exige TODAS as permissões listadas (matriz do data-model, seção 5). */
export const Permissoes = (...permissoes: Permissao[]) =>
  SetMetadata(POLITICA_PERMISSOES, permissoes);

/** Servidor autenticado, com as permissões efetivas de todos os seus perfis. */
export interface ServidorAtual {
  id: string;
  nome: string;
  usuario: string | null;
  email: string;
  deveTrocarSenha: boolean;
  perfis: string[];
  permissoes: ReadonlySet<Permissao>;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      servidor?: ServidorAtual;
    }
  }
}
