'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ROTULO_DECISAO } from '../../../../src/api-cliente/decisoes';
import { carregarContexto, resumoDoRecurso } from '../../../../src/decisoes/contexto';
import { podeUsar, useEu } from '../../../../src/painel/EuContexto';
import { brData } from '../../../../src/pessoas/SituacaoDeAcesso';
import { Alerta } from '../../../../src/ui/Alerta';
import { AvisoDeSucesso } from '../../../../src/ui/AvisoDeSucesso';
import { BlocoDaListagem } from '../../../../src/ui/BlocoDaListagem';
import { CabecalhoDePagina } from '../../../../src/ui/CabecalhoDePagina';
import { useCarregar } from '../../../../src/ui/useCarregar';

export default function HistoricoDeDecisoes() {
  const { pessoaId } = useParams<{ pessoaId: string }>();
  const eu = useEu();
  const { dados: ctx, erro } = useCarregar(() => carregarContexto(pessoaId));
  const permitido = podeUsar(eu, 'registrar_decisao');
  const nome = ctx?.pessoa.nome ?? 'Pessoa';

  return (
    <>
      <CabecalhoDePagina
        titulo={`Decisões de ${nome}`}
        descricao="Histórico de decisões administrativas e recursos."
        trilha={[
          { rotulo: 'Início', href: '/painel' },
          { rotulo: 'Decisões', href: '/decisoes' },
          { rotulo: nome },
        ]}
      />
      <AvisoDeSucesso />
      {erro ? <Alerta>{erro}</Alerta> : null}
      {ctx ? (
        <BlocoDaListagem
          id="titulo-historico"
          titulo={`Histórico de ${ctx.pessoa.nome}`}
          cadastro={{
            rotulo: 'Registrar decisão',
            href: `/decisoes/${pessoaId}/nova`,
            permitido: permitido && !!ctx.indicacaoId,
          }}
        >
          {!ctx.indicacaoId ? (
            <p>
              Esta pessoa não tem indicação em autorização, então só há histórico para consultar.
            </p>
          ) : null}
          {ctx.decisoes.length === 0 ? <p>Nenhuma decisão registrada.</p> : null}
          {ctx.decisoes.length > 0 ? (
            <div className="mn-table-wrap">
              <table className="mn-table">
                <caption className="mn-visually-hidden">Decisões da pessoa</caption>
                <thead>
                  <tr>
                    <th scope="col">Decisão</th>
                    <th scope="col">Data</th>
                    <th scope="col">Processo SEI</th>
                    <th scope="col">Recurso</th>
                    <th scope="col">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {ctx.decisoes.map((d) => (
                    <tr key={d.id}>
                      <td>
                        {ROTULO_DECISAO[d.tipo]}
                        {d.suspensaoDias ? ` de ${d.suspensaoDias} dias` : ''}
                        <br />
                        <span className="mn-form-hint">{d.fundamentacao}</span>
                      </td>
                      <td>{brData(d.dataDecisao)}</td>
                      <td>{d.processoSei}</td>
                      <td>{d.tipo === 'DESCREDENCIAMENTO' ? resumoDoRecurso(d) : '—'}</td>
                      <td>
                        {permitido && d.tipo === 'DESCREDENCIAMENTO' && !d.recurso ? (
                          <Link
                            className="mn-btn mn-btn-sm mn-btn-outline"
                            href={`/decisoes/${pessoaId}/${d.id}/recurso`}
                          >
                            Registrar recurso
                          </Link>
                        ) : null}
                        {permitido && d.recurso?.resultado === 'PENDENTE' ? (
                          <Link
                            className="mn-btn mn-btn-sm mn-btn-outline"
                            href={`/decisoes/${pessoaId}/${d.id}/julgamento`}
                          >
                            Julgar recurso
                          </Link>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </BlocoDaListagem>
      ) : null}
    </>
  );
}
