'use client';

import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { mensagemDeErro } from '../../../../../../../src/api-cliente';
import { funcionamentoEm } from '../../../../../../../src/api-cliente/coworking';
import { criarModalidade, obterEdital } from '../../../../../../../src/api-cliente/editais';
import { ModalidadeForm } from '../../../../../../../src/editais/ModalidadeForm';
import { Alerta } from '../../../../../../../src/ui/Alerta';
import { guardarAviso } from '../../../../../../../src/ui/aviso';
import { CabecalhoDoFormulario } from '../../../../../../../src/ui/PaginaDeFormulario';
import { useCarregar } from '../../../../../../../src/ui/useCarregar';

export default function NovaModalidade() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const edital = useCarregar(() => obterEdital(id));
  const funcionamento = useCarregar(() => funcionamentoEm());
  const [erro, setErro] = useState<string | null>(null);
  const e = edital.dados;
  const ficha = `/editais/lista/${id}`;
  const turnos = [...new Set(funcionamento.dados?.turnos.map((t) => t.nome) ?? [])];
  const mensagem = erro ?? edital.erro ?? funcionamento.erro;
  return (
    <>
      <CabecalhoDoFormulario
        titulo="Nova modalidade"
        lista={{ rotulo: 'Editais', href: '/editais/lista' }}
        intermediarios={[{ rotulo: e ? `Edital ${e.numero}/${e.ano}` : 'Edital', href: ficha }]}
      />
      {mensagem ? <Alerta>{mensagem}</Alerta> : null}
      {e && funcionamento.dados ? (
        <ModalidadeForm
          prefixo="nova"
          turnosDisponiveis={turnos}
          rotuloBotao="Cadastrar modalidade"
          voltarHref={ficha}
          aoErro={setErro}
          aoSalvar={async (corpo) => {
            setErro(null);
            try {
              await criarModalidade(e.id, corpo);
              guardarAviso('Modalidade criada.');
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
