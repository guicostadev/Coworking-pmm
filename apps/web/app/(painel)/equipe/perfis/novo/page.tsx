'use client';

import { LISTA_DE_PERFIS, PerfilForm } from '../../../../../src/equipe/PerfilForm';
import { CabecalhoDoFormulario } from '../../../../../src/ui/PaginaDeFormulario';

export default function NovoPerfil() {
  return (
    <>
      <CabecalhoDoFormulario
        titulo="Novo perfil"
        descricao="Cada perfil reúne as permissões que a pessoa pode usar."
        lista={{ rotulo: 'Perfis e permissões', href: LISTA_DE_PERFIS }}
      />
      <PerfilForm />
    </>
  );
}
