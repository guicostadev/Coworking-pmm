'use client';

import { LISTA_DE_PROGRAMAS, ProgramaForm } from '../../../../../src/editais/ProgramaForm';
import { CabecalhoDoFormulario } from '../../../../../src/ui/PaginaDeFormulario';

export default function NovoPrograma() {
  return (
    <>
      <CabecalhoDoFormulario
        titulo="Novo programa"
        descricao="Programas reúnem editais e ações."
        lista={{ rotulo: 'Programas', href: LISTA_DE_PROGRAMAS }}
      />
      <ProgramaForm />
    </>
  );
}
