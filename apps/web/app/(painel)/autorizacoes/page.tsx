'use client';

import Link from 'next/link';
import { useState } from 'react';
import { listarAutorizacoes } from '../../../src/api-cliente/autorizacoes';
import { brData } from '../../../src/pessoas/SituacaoDeAcesso';
import { podeUsar, useEu } from '../../../src/painel/EuContexto';
import { Alerta } from '../../../src/ui/Alerta';
import { CabecalhoDePagina } from '../../../src/ui/CabecalhoDePagina';
import { useCarregar } from '../../../src/ui/useCarregar';

export default function Autorizacoes() {
  const eu = useEu();
  const [pendentes, setPendentes] = useState(podeUsar(eu, 'aprovar_indicacao'));
  const { dados, erro } = useCarregar(() => listarAutorizacoes(pendentes), [pendentes]);

  return (
    <>
      <CabecalhoDePagina
        titulo="Autorizações"
        descricao="Cada autorização liga um titular a um edital e modalidade, ou a uma ação, por um período."
      />
      {podeUsar(eu, 'emitir_autorizacao') ? (
        <p>
          <Link className="mn-btn mn-btn-primary" href="/autorizacoes/nova">
            Emitir autorização
          </Link>
        </p>
      ) : null}
      {erro ? <Alerta>{erro}</Alerta> : null}
      <div className="mn-bloco">
        <label className="mn-checkbox">
          <input
            type="checkbox"
            checked={pendentes}
            onChange={(e) => setPendentes(e.target.checked)}
          />
          <span>Só com indicações aguardando aprovação</span>
        </label>
      </div>
      <div className="mn-bloco" aria-live="polite">
        {dados && dados.itens.length === 0 ? (
          <p>
            {pendentes ? 'Nenhuma indicação aguardando aprovação.' : 'Nenhuma autorização emitida.'}
          </p>
        ) : null}
        {dados && dados.itens.length > 0 ? (
          <div className="mn-table-wrap">
            <table className="mn-table">
              <caption className="mn-visually-hidden">Autorizações</caption>
              <thead>
                <tr>
                  <th scope="col">Titular</th>
                  <th scope="col">Vínculo</th>
                  <th scope="col">Período</th>
                  <th scope="col">Indicações</th>
                </tr>
              </thead>
              <tbody>
                {dados.itens.map((a) => (
                  <tr key={a.id}>
                    <td>
                      <Link href={`/autorizacoes/${a.id}`}>{a.titularNome}</Link>
                    </td>
                    <td>{a.vinculo.rotulo}</td>
                    <td>
                      {brData(a.inicio)} a {brData(a.fim)}
                      {a.encerradaEm ? ' (encerrada)' : ''}
                    </td>
                    <td>
                      {a.indicacoesTotal}
                      {a.indicacoesPendentes > 0 ? (
                        <span className="mn-badge mn-badge-warning">
                          {' '}
                          {a.indicacoesPendentes} aguardando
                        </span>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </div>
    </>
  );
}
