'use client';

import Link from 'next/link';
import { regrasDeRetencao, ROTULO_RETENCAO } from '../../../../src/api-cliente/lgpd';
import { brData } from '../../../../src/pessoas/SituacaoDeAcesso';
import { Alerta } from '../../../../src/ui/Alerta';
import { AvisoDeSucesso } from '../../../../src/ui/AvisoDeSucesso';
import { BlocoDaListagem } from '../../../../src/ui/BlocoDaListagem';
import { CabecalhoDePagina } from '../../../../src/ui/CabecalhoDePagina';
import { useCarregar } from '../../../../src/ui/useCarregar';

export default function Retencao() {
  const { dados, erro } = useCarregar(regrasDeRetencao);
  return (
    <>
      <CabecalhoDePagina
        titulo="Retenção de dados"
        descricao="Prazos para eliminar dados que a lei não manda guardar. A rotina roda todo dia às 02:00."
      />
      <AvisoDeSucesso />
      {erro ? <Alerta>{erro}</Alerta> : null}
      <BlocoDaListagem id="lista-regras" titulo="Regras de retenção">
        {dados ? (
          <div className="mn-table-wrap">
            <table className="mn-table">
              <caption className="mn-visually-hidden">Regras de retenção</caption>
              <thead>
                <tr>
                  <th scope="col">Dado</th>
                  <th scope="col">Prazo</th>
                  <th scope="col">Referência</th>
                  <th scope="col">Atualizada em</th>
                  <th scope="col">Ações</th>
                </tr>
              </thead>
              <tbody>
                {dados.map((r) => (
                  <tr key={r.tipo}>
                    <td>{ROTULO_RETENCAO[r.tipo] ?? r.tipo}</td>
                    <td>{r.prazoDias} dias</td>
                    <td>{r.referencia}</td>
                    <td>{brData(r.atualizadoEm)}</td>
                    <td>
                      <Link
                        className="mn-btn mn-btn-sm mn-btn-outline"
                        href={`/dados-pessoais/retencao/${r.tipo}/editar`}
                        aria-label={`Editar regra: ${ROTULO_RETENCAO[r.tipo] ?? r.tipo}`}
                      >
                        Editar
                      </Link>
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
