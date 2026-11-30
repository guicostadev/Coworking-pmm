'use client';

import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { mensagemDeErro } from '../../../../../../../../src/api-cliente';
import { funcionamentoEm } from '../../../../../../../../src/api-cliente/coworking';
import { alterarModalidade, obterEdital } from '../../../../../../../../src/api-cliente/editais';
import { ModalidadeForm } from '../../../../../../../../src/editais/ModalidadeForm';
import { Alerta } from '../../../../../../../../src/ui/Alerta';
import { guardarAviso } from '../../../../../../../../src/ui/aviso';
import { CabecalhoDoFormulario } from '../../../../../../../../src/ui/PaginaDeFormulario';
import { useCarregar } from '../../../../../../../../src/ui/useCarregar';

export default function EditarModalidade() {
  const { id, mid } = useParams<{ id: string; mid: string }>();
  const router = useRouter();
  const edital = useCarregar(() => obterEdital(id));
  const funcionamento = useCarregar(() => funcionamentoEm());
  const [erro, setErro] = useState<string | null>(null);
  const e = edital.dados;
  const modalidade = e?.modalidades.find((m) => m.id === mid);
  const ficha = `/editais/lista/${id}`;
  const turnos = [...new Set(funcionamento.dados?.turnos.map((t) => t.nome) ?? [])];
  const mensagem = erro ?? edital.erro ?? funcionamento.erro;
  return (
    <>
      <CabecalhoDoFormulario
        titulo="Editar modalidade"
        lista={{ rotulo: 'Editais', href: '/editais/lista' }}
        intermediarios={[{ rotulo: e ? `Edital ${e.numero}/${e.ano}` : 'Edital', href: ficha }]}
      />
      {mensagem ? <Alerta>{mensagem}</Alerta> : null}
      {e && !modalidade ? <Alerta>Modalidade não encontrada.</Alerta> : null}
      {e && modalidade && funcionamento.dados ? (
        <ModalidadeForm
          key={modalidade.id}
          prefixo={`mod-${modalidade.id}`}
          turnosDisponiveis={turnos}
          inicial={modalidade}
          rotuloBotao="Salvar modalidade"
          voltarHref={ficha}
          aoErro={setErro}
          aoSalvar={async (corpo) => {
            setErro(null);
            try {
              await alterarModalidade(e.id, modalidade.id, corpo);
              guardarAviso('Modalidade salva.');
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
