'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { mensagemDeErro } from '../../../../../src/api-cliente';
import { criarEdital, listarProgramas } from '../../../../../src/api-cliente/editais';
import { EditalForm } from '../../../../../src/editais/EditalForm';
import { Alerta } from '../../../../../src/ui/Alerta';
import { guardarAviso } from '../../../../../src/ui/aviso';
import { CabecalhoDoFormulario } from '../../../../../src/ui/PaginaDeFormulario';
import { useCarregar } from '../../../../../src/ui/useCarregar';

const LISTA = '/editais/lista';

export default function NovoEdital() {
  const router = useRouter();
  const programas = useCarregar(listarProgramas);
  const [erro, setErro] = useState<string | null>(null);
  const mensagem = erro ?? programas.erro;
  return (
    <>
      <CabecalhoDoFormulario
        titulo="Novo edital"
        descricao="Depois de criar o edital, cadastre as modalidades que dividem as vagas."
        lista={{ rotulo: 'Editais', href: LISTA }}
      />
      {mensagem ? <Alerta>{mensagem}</Alerta> : null}
      {programas.dados ? (
        <EditalForm
          programas={programas.dados.itens.filter((p) => p.ativo)}
          rotuloBotao="Cadastrar edital"
          voltarHref={LISTA}
          aoErro={setErro}
          aoSalvar={async (corpo) => {
            setErro(null);
            try {
              const novo = await criarEdital(corpo);
              guardarAviso('Edital cadastrado.');
              router.push(`${LISTA}/${novo.id}`);
            } catch (e) {
              setErro(mensagemDeErro(e));
            }
          }}
        />
      ) : null}
    </>
  );
}
