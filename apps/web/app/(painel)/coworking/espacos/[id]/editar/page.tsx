'use client';

import { useParams } from 'next/navigation';
import { listarEspacos } from '../../../../../../src/api-cliente/coworking';
import { EspacoForm, LISTA_DE_ESPACOS } from '../../../../../../src/coworking/EspacoForm';
import { Alerta } from '../../../../../../src/ui/Alerta';
import { CabecalhoDoFormulario } from '../../../../../../src/ui/PaginaDeFormulario';
import { useCarregar } from '../../../../../../src/ui/useCarregar';

export default function EditarEspaco() {
  const { id } = useParams<{ id: string }>();
  const { dados, erro } = useCarregar(listarEspacos);
  const espaco = dados?.itens.find((e) => e.id === id);
  return (
    <>
      <CabecalhoDoFormulario
        titulo="Editar espaço"
        lista={{ rotulo: 'Espaços de trabalho', href: LISTA_DE_ESPACOS }}
      />
      {erro ? <Alerta>{erro}</Alerta> : null}
      {dados && !espaco ? <Alerta>Espaço não encontrado.</Alerta> : null}
      {espaco ? <EspacoForm key={espaco.id} inicial={espaco} /> : null}
    </>
  );
}
