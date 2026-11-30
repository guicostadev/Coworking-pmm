'use client';

import { useParams } from 'next/navigation';
import { listarProgramas } from '../../../../../../src/api-cliente/editais';
import { LISTA_DE_PROGRAMAS, ProgramaForm } from '../../../../../../src/editais/ProgramaForm';
import { Alerta } from '../../../../../../src/ui/Alerta';
import { CabecalhoDoFormulario } from '../../../../../../src/ui/PaginaDeFormulario';
import { useCarregar } from '../../../../../../src/ui/useCarregar';

export default function EditarPrograma() {
  const { id } = useParams<{ id: string }>();
  const { dados, erro } = useCarregar(listarProgramas);
  const programa = dados?.itens.find((p) => p.id === id);
  return (
    <>
      <CabecalhoDoFormulario
        titulo="Editar programa"
        lista={{ rotulo: 'Programas', href: LISTA_DE_PROGRAMAS }}
      />
      {erro ? <Alerta>{erro}</Alerta> : null}
      {dados && !programa ? <Alerta>Programa não encontrado.</Alerta> : null}
      {programa ? <ProgramaForm key={programa.id} inicial={programa} /> : null}
    </>
  );
}
