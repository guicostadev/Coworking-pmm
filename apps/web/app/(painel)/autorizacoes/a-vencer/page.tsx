'use client';

import Link from 'next/link';
import { useState } from 'react';
import { autorizacoesAVencer } from '../../../../src/api-cliente/autorizacoes';
import { brData } from '../../../../src/pessoas/SituacaoDeAcesso';
import { Alerta } from '../../../../src/ui/Alerta';
import { BlocoDaListagem } from '../../../../src/ui/BlocoDaListagem';
import { CabecalhoDePagina } from '../../../../src/ui/CabecalhoDePagina';
import { EstadoVazio } from '../../../../src/ui/EstadoVazio';
import { Filtros } from '../../../../src/ui/Filtros';
import { Selecao } from '../../../../src/ui/Selecao';
import { useCarregar } from '../../../../src/ui/useCarregar';

export default function AVencer() {
  const [dias, setDias] = useState('30');
  const { dados, erro } = useCarregar(() => autorizacoesAVencer(Number(dias)), [dias]);

  return (
    <>
      <CabecalhoDePagina
        titulo={`A vencer em ${dias} dias`}
        descricao="Autorizações vigentes que terminam no prazo escolhido, para renovar ou encerrar a tempo."
      />
      {erro ? <Alerta>{erro}</Alerta> : null}
      <Filtros
        rotulo="Escolher o prazo"
        aoEnviar={(e) => e.preventDefault()}
        rotuloDoBotao="Atualizar"
      >
        <Selecao
          id="a-vencer-dias"
          rotulo="Prazo"
          value={dias}
          onChange={(e) => setDias(e.target.value)}
          opcoes={[
            { valor: '7', rotulo: '7 dias' },
            { valor: '15', rotulo: '15 dias' },
            { valor: '30', rotulo: '30 dias' },
            { valor: '60', rotulo: '60 dias' },
          ]}
        />
      </Filtros>
      <BlocoDaListagem id="lista-a-vencer" titulo="Autorizações a vencer">
        {dados && dados.length === 0 ? (
          <EstadoVazio titulo="Nenhuma autorização termina nesse prazo" />
        ) : null}
        {dados && dados.length > 0 ? (
          <div className="mn-table-wrap">
            <table className="mn-table">
              <caption className="mn-visually-hidden">Autorizações a vencer</caption>
              <thead>
                <tr>
                  <th scope="col">Titular</th>
                  <th scope="col">Vínculo</th>
                  <th scope="col">Termina em</th>
                  <th scope="col">Restam</th>
                  <th scope="col">Pessoas</th>
                </tr>
              </thead>
              <tbody>
                {dados.map((a) => (
                  <tr key={a.autorizacaoId}>
                    <td>
                      <Link href={`/autorizacoes/${a.autorizacaoId}`}>{a.titular.nome}</Link>
                    </td>
                    <td>{[a.edital, a.vinculo].filter(Boolean).join(' — ')}</td>
                    <td>{brData(a.fim)}</td>
                    <td>{a.diasRestantes === 1 ? '1 dia' : `${a.diasRestantes} dias`}</td>
                    <td>{a.pessoasAprovadas}</td>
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
