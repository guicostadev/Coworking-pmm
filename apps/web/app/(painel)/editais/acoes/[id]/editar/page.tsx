'use client';

import { useParams } from 'next/navigation';
import { listarAcoes } from '../../../../../../src/api-cliente/editais';
import { AcaoForm, LISTA_DE_ACOES } from '../../../../../../src/editais/AcaoForm';
import { Alerta } from '../../../../../../src/ui/Alerta';
import { CabecalhoDoFormulario } from '../../../../../../src/ui/PaginaDeFormulario';
import { useCarregar } from '../../../../../../src/ui/useCarregar';

export default function EditarAcao() {
  const { id } = useParams<{ id: string }>();
  const { dados, erro } = useCarregar(listarAcoes);
  const acao = dados?.itens.find((a) => a.id === id);
  return (
    <>
      <CabecalhoDoFormulario
        titulo="Editar ação"
        lista={{ rotulo: 'Ações', href: LISTA_DE_ACOES }}
      />
      {erro ? <Alerta>{erro}</Alerta> : null}
      {dados && !acao ? <Alerta>Ação não encontrada.</Alerta> : null}
      {acao ? <AcaoForm key={acao.id} inicial={acao} /> : null}
    </>
  );
}
