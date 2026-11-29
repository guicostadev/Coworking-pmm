export interface PerfilResumo {
  id: string;
  nome: string;
}

export interface ServidorView {
  id: string;
  usuario: string | null;
  nome: string;
  email: string;
  ativo: boolean;
  deveTrocarSenha: boolean;
  desativadoEm: string | null;
  perfis: PerfilResumo[];
}

export interface PerfilView {
  id: string;
  nome: string;
  sistema: boolean;
  permissoes: string[];
}

export const EquipeView = {
  servidor(s: {
    id: string;
    username: string | null;
    name: string;
    email: string;
    ativo: boolean;
    deveTrocarSenha: boolean;
    desativadoEm: Date | null;
    perfis: { perfil: { id: string; nome: string } }[];
  }): ServidorView {
    return {
      id: s.id,
      usuario: s.username,
      nome: s.name,
      email: s.email,
      ativo: s.ativo,
      deveTrocarSenha: s.deveTrocarSenha,
      desativadoEm: s.desativadoEm?.toISOString() ?? null,
      perfis: s.perfis.map((p) => ({ id: p.perfil.id, nome: p.perfil.nome })),
    };
  },

  perfil(p: {
    id: string;
    nome: string;
    sistema: boolean;
    permissoes: { permissao: string }[];
  }): PerfilView {
    return {
      id: p.id,
      nome: p.nome,
      sistema: p.sistema,
      permissoes: p.permissoes.map((x) => x.permissao).sort(),
    };
  },
};
