'use client';

import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { mensagemDeErro } from '../../../../../../src/api-cliente';
import {
  alterarEdital,
  listarProgramas,
  obterEdital,
} from '../../../../../../src/api-cliente/editais';
import { EditalForm } from '../../../../../../src/editais/EditalForm';
import { Alerta } from '../../../../../../src/ui/Alerta';
import { guardarAviso } from '../../../../../../src/ui/aviso';
import { CabecalhoDoFormulario } from '../../../../../../src/ui/PaginaDeFormulario';
import { useCarregar } from '../../../../../../src/ui/useCarregar';

export default function EditarEdital() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const edital = useCarregar(() => obterEdital(id));
  const programas = useCarregar(listarProgramas);
  const [erro, setErro] = useState<string | null>(null);
  const e = edital.dados;
  const ficha = `/editais/lista/${id}`;
  const mensagem = erro ?? edital.erro ?? programas.erro;
  return (
    <>
      <CabecalhoDoFormulario
        titulo="Editar edital"
        lista={{ rotulo: 'Editais', href: '/editais/lista' }}
        intermediarios={[{ rotulo: e ? `Edital ${e.numero}/${e.ano}` : 'Edital', href: ficha }]}
      />
      {mensagem ? <Alerta>{mensagem}</Alerta> : null}
      {e && programas.dados ? (
        <EditalForm
          key={e.id}
          programas={programas.dados.itens}
          inicial={e}
          rotuloBotao="Salvar edital"
          voltarHref={ficha}
          aoErro={setErro}
          aoSalvar={async (corpo) => {
            setErro(null);
            try {
              await alterarEdital(e.id, corpo);
              guardarAviso('Edital salvo.');
              router.push(ficha);
            } catch (e2) {
              setErro(mensagemDeErro(e2));
            }
          }}
        />
      ) : null}
    </>
  );
}
