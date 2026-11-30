import type { PerfilEntrada, NovoServidor } from '@coworking/contratos';
import { chamarApi } from './index';

export interface PerfilResumo {
  id: string;
  nome: string;
}
export interface Servidor {
  id: string;
  usuario: string | null;
  nome: string;
  email: string;
  ativo: boolean;
  deveTrocarSenha: boolean;
  desativadoEm: string | null;
  perfis: PerfilResumo[];
}
export interface Perfil {
  id: string;
  nome: string;
  sistema: boolean;
  permissoes: string[];
}
export interface RegistroDeAuditoria {
  id: string;
  ocorridoEm: string;
  servidor: { id: string; nome: string } | null;
  ator: string;
  acao: string;
  entidade: string;
  entidadeId: string | null;
  antes: unknown;
  depois: unknown;
}
export interface FiltroDeAuditoria {
  acao?: string;
  entidade?: string;
  de?: string;
  ate?: string;
  pagina?: number;
}

const enviar = <T>(metodo: string, caminho: string, corpo?: unknown) =>
  chamarApi<T>(caminho, {
    method: metodo,
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });

export const listarServidores = () => chamarApi<Servidor[]>('/servidores');
export const criarServidor = (d: NovoServidor) => enviar<Servidor>('POST', '/servidores', d);
export const alterarPerfisDoServidor = (id: string, perfis: string[]) =>
  enviar<Servidor>('PATCH', `/servidores/${id}/perfis`, { perfis });
export const desativarServidor = (id: string) =>
  enviar<Servidor>('POST', `/servidores/${id}/desativacao`);
export const reativarServidor = (id: string) =>
  enviar<Servidor>('POST', `/servidores/${id}/reativacao`);
export const redefinirSenhaDoServidor = (id: string) =>
  enviar<Servidor>('POST', `/servidores/${id}/redefinicao-senha`);

export const listarPerfis = () => chamarApi<Perfil[]>('/perfis');
export const criarPerfil = (d: PerfilEntrada) => enviar<Perfil>('POST', '/perfis', d);
export const atualizarPerfil = (id: string, d: PerfilEntrada) =>
  enviar<Perfil>('PUT', `/perfis/${id}`, d);

export const consultarAuditoria = (f: FiltroDeAuditoria) => {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(f)) if (v !== undefined && v !== '') q.set(k, String(v));
  return chamarApi<{ itens: RegistroDeAuditoria[]; total: number; pagina: number }>(
    `/auditoria?${q}`,
  );
};
