'use client';

import { AcaoForm, LISTA_DE_ACOES } from '../../../../../src/editais/AcaoForm';
import { CabecalhoDoFormulario } from '../../../../../src/ui/PaginaDeFormulario';

export default function NovaAcao() {
  return (
    <>
      <CabecalhoDoFormulario
        titulo="Nova ação"
        descricao="Curso ou atividade de uma instituição, com período, horários e vagas próprias."
        lista={{ rotulo: 'Ações', href: LISTA_DE_ACOES }}
      />
      <AcaoForm />
    </>
  );
}
