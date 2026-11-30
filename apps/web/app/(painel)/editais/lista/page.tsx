'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { mensagemDeErro } from '../../../../src/api-cliente';
import { criarEdital, listarEditais, listarProgramas } from '../../../../src/api-cliente/editais';
import { Alerta } from '../../../../src/ui/Alerta';
import { ABAS_EDITAIS, CabecalhoDePagina } from '../../../../src/ui/CabecalhoDePagina';
import { useCarregar } from '../../../../src/ui/useCarregar';
import { EditalForm } from '../../../../src/editais/EditalForm';
import { EstadoVazio } from '../../../../src/ui/EstadoVazio';

export default function ListaDeEditais() {
  const router = useRouter();
  const editais = useCarregar(listarEditais);
  const programas = useCarregar(listarProgramas);
  const [erro, setErro] = useState<string | null>(null);

  const nomePrograma = (id: string) => programas.dados?.itens.find((p) => p.id === id)?.nome ?? '—';
  const mensagem = erro ?? editais.erro ?? programas.erro;

  return (
    <>
      <CabecalhoDePagina
        titulo="Editais"
        descricao="Cada edital tem vagas, vigência e regras próprias; as modalidades dividem as vagas."
        abas={ABAS_EDITAIS}
        atual="/editais/lista"
        ariaAbas="Editais e ações"
      />
      {mensagem ? <Alerta>{mensagem}</Alerta> : null}
      <div className="app-bloco">
        {editais.dados && editais.dados.itens.length === 0 ? (
          <EstadoVazio titulo="Nenhum edital cadastrado" />
        ) : null}
        {editais.dados && editais.dados.itens.length > 0 ? (
          <div className="mn-table-wrap">
            <table className="mn-table">
              <caption className="mn-visually-hidden">Editais cadastrados</caption>
              <thead>
                <tr>
                  <th scope="col">Edital</th>
                  <th scope="col">Programa</th>
                  <th scope="col">Vigência</th>
                  <th scope="col">Vagas</th>
                </tr>
              </thead>
              <tbody>
                {editais.dados.itens.map((e) => (
                  <tr key={e.id}>
                    <td>
                      <Link href={`/editais/lista/${e.id}`}>
                        {e.numero}/{e.ano}
                      </Link>
                    </td>
                    <td>{nomePrograma(e.programaId)}</td>
                    <td>
                      {e.vigenciaInicio.split('-').reverse().join('/')} a{' '}
                      {e.vigenciaFim.split('-').reverse().join('/')}
                    </td>
                    <td>{e.vagasTotal}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </div>
      <section className="app-bloco" aria-labelledby="titulo-novo-edital">
        <h2 id="titulo-novo-edital" className="mn-h2">
          Novo edital
        </h2>
        {programas.dados ? (
          <EditalForm
            programas={programas.dados.itens.filter((p) => p.ativo)}
            rotuloBotao="Criar edital"
            aoErro={setErro}
            aoSalvar={async (corpo) => {
              setErro(null);
              try {
                const novo = await criarEdital(corpo);
                router.push(`/editais/lista/${novo.id}`);
              } catch (e) {
                setErro(mensagemDeErro(e));
              }
            }}
          />
        ) : null}
      </section>
    </>
  );
}
