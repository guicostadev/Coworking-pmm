'use client';

import Link from 'next/link';
import { useState } from 'react';
import { listarAutorizacoes } from '../../../src/api-cliente/autorizacoes';
import { brData } from '../../../src/pessoas/SituacaoDeAcesso';
import { podeUsar, useEu } from '../../../src/painel/EuContexto';
import { Alerta } from '../../../src/ui/Alerta';
import { Cartao } from '../../../src/ui/Cartao';
import { CabecalhoDePagina } from '../../../src/ui/CabecalhoDePagina';
import { EstadoVazio } from '../../../src/ui/EstadoVazio';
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
        acao={
          podeUsar(eu, 'emitir_autorizacao') ? (
            <Link className="mn-btn mn-btn-primary" href="/autorizacoes/nova">
              Emitir autorização
            </Link>
          ) : null
        }
      />
      {erro ? <Alerta>{erro}</Alerta> : null}
      <Cartao id="filtros-autorizacoes" rotulo="Filtros">
        <label className="mn-checkbox">
          <input
            type="checkbox"
            checked={pendentes}
            onChange={(e) => setPendentes(e.target.checked)}
          />
          <span>Só com indicações aguardando aprovação</span>
        </label>
      </Cartao>
      <div className="mn-stack" aria-live="polite">
        {dados && dados.itens.length === 0 ? (
          <EstadoVazio
            titulo={
              pendentes ? 'Nenhuma indicação aguardando aprovação' : 'Nenhuma autorização emitida'
            }
            texto={
              pendentes
                ? 'Desmarque o filtro para ver todas as autorizações.'
                : 'As autorizações emitidas aparecem aqui.'
            }
          />
        ) : null}
        {dados && dados.itens.length > 0 ? (
          <>
            <div className="mn-table-wrap mn-table-stack">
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
                      <td data-label="Titular">
                        <Link className="mn-link" href={`/autorizacoes/${a.id}`}>
                          {a.titularNome}
                        </Link>
                      </td>
                      <td data-label="Vínculo">{a.vinculo.rotulo}</td>
                      <td data-label="Período">
                        {brData(a.inicio)} a {brData(a.fim)}
                        {a.encerradaEm ? ' (encerrada)' : ''}
                      </td>
                      <td data-label="Indicações">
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
            <div className="mn-table-footer">
              <span>{dados.itens.length} registro(s)</span>
            </div>
          </>
        ) : null}
      </div>
    </>
  );
}
