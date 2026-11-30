'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { listarProgramas, obterEdital } from '../../../../../src/api-cliente/editais';
import { podeUsar, useEu } from '../../../../../src/painel/EuContexto';
import { Alerta } from '../../../../../src/ui/Alerta';
import { AvisoDeSucesso } from '../../../../../src/ui/AvisoDeSucesso';
import { BlocoDaListagem } from '../../../../../src/ui/BlocoDaListagem';
import { CabecalhoDePagina } from '../../../../../src/ui/CabecalhoDePagina';
import { EstadoVazio } from '../../../../../src/ui/EstadoVazio';
import { useCarregar } from '../../../../../src/ui/useCarregar';

const brData = (iso: string) => iso.split('-').reverse().join('/');
const sim = (v: boolean) => (v ? 'Sim' : 'Não');

export default function FichaDoEdital() {
  const { id } = useParams<{ id: string }>();
  const eu = useEu();
  const edital = useCarregar(() => obterEdital(id));
  const programas = useCarregar(listarProgramas);
  const e = edital.dados;
  const somaVagas = e?.modalidades.reduce((s, m) => s + m.vagas, 0) ?? 0;
  const permitido = podeUsar(eu, 'gerir_editais_acoes');
  const mensagem = edital.erro ?? programas.erro;
  const programa = programas.dados?.itens.find((p) => p.id === e?.programaId)?.nome ?? '—';
  const titulo = e ? `Edital ${e.numero}/${e.ano}` : 'Edital';

  return (
    <>
      <CabecalhoDePagina
        titulo={titulo}
        descricao={
          e ? `${somaVagas} de ${e.vagasTotal} vagas distribuídas em modalidades.` : undefined
        }
        trilha={[
          { rotulo: 'Início', href: '/painel' },
          { rotulo: 'Editais', href: '/editais/lista' },
          { rotulo: titulo },
        ]}
        acao={
          permitido ? (
            <Link className="mn-btn mn-btn-outline" href={`/editais/lista/${id}/editar`}>
              Editar edital
            </Link>
          ) : null
        }
      />
      <AvisoDeSucesso />
      {mensagem ? <Alerta>{mensagem}</Alerta> : null}

      {e ? (
        <>
          <section className="mn-card" aria-labelledby="titulo-dados">
            <div className="mn-card-header">
              <h2 className="mn-h2" id="titulo-dados">
                Dados do edital
              </h2>
            </div>
            <dl className="app-bloco">
              <dt>Programa</dt>
              <dd>{programa}</dd>
              <dt>Vigência</dt>
              <dd>
                {brData(e.vigenciaInicio)} a {brData(e.vigenciaFim)}
              </dd>
              <dt>Vagas do edital</dt>
              <dd>{e.vagasTotal}</dd>
              <dt>Vigência padrão da autorização</dt>
              <dd>{e.vigenciaPadraoMeses} meses</dd>
              <dt>Idade mínima</dt>
              <dd>{e.idadeMinima ?? 0}</dd>
              <dt>Permite renovação</dt>
              <dd>{sim(e.permiteRenovacao)}</dd>
              <dt>Renovação de pessoa física exige pessoa jurídica</dt>
              <dd>{sim(e.exigePjRenovacaoPf)}</dd>
              <dt>Aceita menores de 18 anos</dt>
              <dd>{sim(e.aceitaMenores)}</dd>
              {e.link ? (
                <>
                  <dt>Publicação</dt>
                  <dd>
                    <a href={e.link}>Texto publicado</a>
                  </dd>
                </>
              ) : null}
            </dl>
          </section>

          <BlocoDaListagem
            id="lista-modalidades"
            titulo="Modalidades"
            cadastro={{
              rotulo: 'Nova modalidade',
              href: `/editais/lista/${id}/modalidades/nova`,
              permitido,
            }}
          >
            {e.modalidades.length === 0 ? (
              <EstadoVazio titulo="Nenhuma modalidade cadastrada" />
            ) : (
              <div className="mn-table-wrap">
                <table className="mn-table">
                  <caption className="mn-visually-hidden">Modalidades do edital</caption>
                  <thead>
                    <tr>
                      <th scope="col">Modalidade</th>
                      <th scope="col">Frequência</th>
                      <th scope="col">Carga semanal</th>
                      <th scope="col">Turnos</th>
                      <th scope="col">Vagas</th>
                      <th scope="col">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {e.modalidades.map((m) => (
                      <tr key={m.id}>
                        <td>{m.nome}</td>
                        <td>{m.frequenciaMinDias} dia(s) por semana</td>
                        <td>{m.cargaHorariaSemanalMin / 60} h</td>
                        <td>{m.turnos.join(', ')}</td>
                        <td>{m.vagas}</td>
                        <td>
                          {permitido ? (
                            <Link
                              className="mn-btn mn-btn-sm mn-btn-outline"
                              href={`/editais/lista/${id}/modalidades/${m.id}/editar`}
                              aria-label={`Editar a modalidade ${m.nome}`}
                            >
                              Editar
                            </Link>
                          ) : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </BlocoDaListagem>
        </>
      ) : null}
    </>
  );
}
