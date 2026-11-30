'use client';

import { EspacoForm, LISTA_DE_ESPACOS } from '../../../../../src/coworking/EspacoForm';
import { CabecalhoDoFormulario } from '../../../../../src/ui/PaginaDeFormulario';

export default function NovoEspaco() {
  return (
    <>
      <CabecalhoDoFormulario
        titulo="Novo espaço"
        descricao="Mesas e salas disponíveis no Espaço Coworking."
        lista={{ rotulo: 'Espaços de trabalho', href: LISTA_DE_ESPACOS }}
      />
      <EspacoForm />
    </>
  );
}
