'use client';

import { useState } from 'react';
import { mensagemDeErro } from '../../../../src/api-cliente';
import {
  listarFeriados,
  removerFeriado,
  type Feriado,
} from '../../../../src/api-cliente/coworking';
import { podeUsar, useEu } from '../../../../src/painel/EuContexto';
import { Alerta } from '../../../../src/ui/Alerta';
import { AvisoDeSucesso } from '../../../../src/ui/AvisoDeSucesso';
import { BlocoDaListagem } from '../../../../src/ui/BlocoDaListagem';
import { ABAS_COWORKING, CabecalhoDePagina } from '../../../../src/ui/CabecalhoDePagina';
import { EstadoVazio } from '../../../../src/ui/EstadoVazio';
import { useCarregar } from '../../../../src/ui/useCarregar';
import { ABRANGENCIAS } from '../../../../src/coworking/abrangencias';

export default function Feriados() {
  const eu = useEu();
  const { dados, erro: erroCarga, recarregar } = useCarregar(listarFeriados);
  const [erro, setErro] = useState<string | null>(null);

  async function remover(f: Feriado) {
    setErro(null);
    try {
      await removerFeriado(f.id);
      await recarregar();
    } catch (e2) {
      setErro(mensagemDeErro(e2));
    }
  }

  const mensagem = erro ?? erroCarga;
  return (
    <>
      <CabecalhoDePagina
        titulo="Feriados"
        descricao="Os feriados entram na contagem de dias úteis dos prazos de recurso."
        abas={ABAS_COWORKING}
        atual="/coworking/feriados"
        ariaAbas="Coworking"
      />
      <AvisoDeSucesso />
      {mensagem ? <Alerta>{mensagem}</Alerta> : null}
      <BlocoDaListagem
        id="lista-feriados"
        titulo="Feriados cadastrados"
        cadastro={{
          rotulo: 'Novo feriado',
          href: '/coworking/feriados/novo',
          permitido: podeUsar(eu, 'configurar_coworking'),
        }}
      >
        {dados && dados.itens.length === 0 ? (
          <EstadoVazio titulo="Nenhum feriado cadastrado" />
        ) : null}
        {dados && dados.itens.length > 0 ? (
          <div className="mn-table-wrap">
            <table className="mn-table">
              <caption className="mn-visually-hidden">Feriados cadastrados</caption>
              <thead>
                <tr>
                  <th scope="col">Data</th>
                  <th scope="col">Descrição</th>
                  <th scope="col">Abrangência</th>
                  <th scope="col">Ações</th>
                </tr>
              </thead>
              <tbody>
                {dados.itens.map((f) => (
                  <tr key={f.id}>
                    <td>{f.data.split('-').reverse().join('/')}</td>
                    <td>{f.descricao}</td>
                    <td>{ABRANGENCIAS[f.abrangencia]}</td>
                    <td>
                      <button
                        type="button"
                        className="mn-btn mn-btn-sm mn-btn-outline-danger"
                        onClick={() => remover(f)}
                        aria-label={`Remover o feriado ${f.descricao}`}
                      >
                        Remover
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </BlocoDaListagem>
    </>
  );
}
