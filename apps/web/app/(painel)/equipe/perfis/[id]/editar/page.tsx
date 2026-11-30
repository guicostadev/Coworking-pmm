'use client';

import { useParams } from 'next/navigation';
import { listarPerfis } from '../../../../../../src/api-cliente/equipe';
import { LISTA_DE_PERFIS, PerfilForm } from '../../../../../../src/equipe/PerfilForm';
import { Alerta } from '../../../../../../src/ui/Alerta';
import { CabecalhoDoFormulario } from '../../../../../../src/ui/PaginaDeFormulario';
import { useCarregar } from '../../../../../../src/ui/useCarregar';

export default function EditarPerfil() {
  const { id } = useParams<{ id: string }>();
  const { dados, erro } = useCarregar(listarPerfis);
  const perfil = dados?.find((p) => p.id === id);
  return (
    <>
      <CabecalhoDoFormulario
        titulo="Editar perfil"
        descricao={perfil?.nome}
        lista={{ rotulo: 'Perfis e permissões', href: LISTA_DE_PERFIS }}
      />
      {erro ? <Alerta>{erro}</Alerta> : null}
      {dados && !perfil ? <Alerta>Perfil não encontrado.</Alerta> : null}
      {perfil ? <PerfilForm key={perfil.id} inicial={perfil} /> : null}
    </>
  );
}
