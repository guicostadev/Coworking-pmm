'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { mensagemDeErro } from '../../../../src/api-cliente';
import {
  decidirIndicacao,
  obterAutorizacao,
  ROTULO_INDICACAO,
  type Indicacao,
} from '../../../../src/api-cliente/autorizacoes';
import { podeUsar, useEu } from '../../../../src/painel/EuContexto';
import { brData } from '../../../../src/pessoas/SituacaoDeAcesso';
import { Alerta } from '../../../../src/ui/Alerta';
import { AvisoDeSucesso } from '../../../../src/ui/AvisoDeSucesso';
import { BlocoDaListagem } from '../../../../src/ui/BlocoDaListagem';
import { CabecalhoDePagina } from '../../../../src/ui/CabecalhoDePagina';
import { Campo } from '../../../../src/ui/Campo';
import { AceiteDaIndicacao } from '../../../../src/autorizacoes/AceiteDaIndicacao';
import { MudancasDaAutorizacao } from '../../../../src/autorizacoes/MudancasDaAutorizacao';
import { useCarregar } from '../../../../src/ui/useCarregar';

export default function DetalheDaAutorizacao() {
  const { id } = useParams<{ id: string }>();
  const eu = useEu();
  const { dados: a, erro: erroCarga, recarregar } = useCarregar(() => obterAutorizacao(id));
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [recusando, setRecusando] = useState<string | null>(null);
  const [motivo, setMotivo] = useState('');

  /** Devolve `true` quando a ação deu certo (quem chama decide se fecha o formulário). */
  async function executar(acao: () => Promise<unknown>, texto: string): Promise<boolean> {
    setErro(null);
    setAviso(null);
    try {
      await acao();
      setAviso(texto);
      setRecusando(null);
      setMotivo('');
      await recarregar();
      return true;
    } catch (e) {
      setErro(mensagemDeErro(e));
      return false;
    }
  }

  const aprova = podeUsar(eu, 'aprovar_indicacao');
  const indica = podeUsar(eu, 'emitir_autorizacao');
  const registraAceite = podeUsar(eu, 'registrar_aceite_terminal');
  const decideAceite = podeUsar(eu, 'aprovar_aceite_sei');
  const mensagem = erro ?? erroCarga;

  const linha = (i: Indicacao) => (
    <tr key={i.id}>
      <td>
        <Link href={`/pessoas/${i.pessoaId}`}>{i.pessoaNome}</Link>
      </td>
      <td>
        <span
          className={`mn-badge ${
            i.situacaoBase === 'APROVADA'
              ? 'mn-badge-success'
              : i.situacaoBase === 'AGUARDANDO_APROVACAO'
                ? 'mn-badge-warning'
                : 'mn-badge-danger'
          }`}
        >
          {ROTULO_INDICACAO[i.situacaoBase]}
        </span>
        {i.motivoRecusa ? <span className="mn-form-hint"> Motivo: {i.motivoRecusa}</span> : null}
      </td>
      <td>
        {i.situacaoBase === 'APROVADA' && (registraAceite || decideAceite) ? (
          <AceiteDaIndicacao
            indicacao={i}
            registra={registraAceite}
            decide={decideAceite}
            executar={executar}
          />
        ) : null}
        {i.situacaoBase === 'AGUARDANDO_APROVACAO' && aprova ? (
          recusando === i.id ? (
            <form
              className="mn-form"
              aria-label={`Recusar ${i.pessoaNome}`}
              onSubmit={(e) => {
                e.preventDefault();
                void executar(
                  () => decidirIndicacao(i.id, 'RECUSAR', motivo),
                  'Indicação recusada.',
                );
              }}
            >
              <Campo
                id={`motivo-${i.id}`}
                rotulo={`Motivo da recusa de ${i.pessoaNome}`}
                required
                maxLength={255}
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
              />
              <div className="mn-form-actions">
                <button
                  type="button"
                  className="mn-btn mn-btn-sm mn-btn-outline"
                  onClick={() => setRecusando(null)}
                >
                  Cancelar
                </button>
                <button type="submit" className="mn-btn mn-btn-sm mn-btn-danger">
                  Confirmar recusa
                </button>
              </div>
            </form>
          ) : (
            <>
              <button
                type="button"
                className="mn-btn mn-btn-sm mn-btn-primary"
                aria-label={`Aprovar ${i.pessoaNome}`}
                onClick={() =>
                  executar(() => decidirIndicacao(i.id, 'APROVAR'), 'Indicação aprovada.')
                }
              >
                Aprovar
              </button>{' '}
              <button
                type="button"
                className="mn-btn mn-btn-sm mn-btn-outline-danger"
                aria-label={`Recusar ${i.pessoaNome}`}
                onClick={() => setRecusando(i.id)}
              >
                Recusar
              </button>
            </>
          )
        ) : null}
      </td>
    </tr>
  );

  return (
    <>
      <CabecalhoDePagina
        titulo={a ? `Autorização de ${a.titularNome}` : 'Autorização'}
        trilha={[
          { rotulo: 'Início', href: '/painel' },
          { rotulo: 'Autorizações', href: '/autorizacoes' },
          { rotulo: a ? `Autorização de ${a.titularNome}` : 'Autorização' },
        ]}
        descricao={
          a
            ? `${a.vinculoRotulo} · ${brData(a.inicio)} a ${brData(a.fim)}${a.encerradaEm ? ' (encerrada)' : ''}`
            : undefined
        }
      />
      {mensagem ? <Alerta>{mensagem}</Alerta> : null}
      <AvisoDeSucesso mensagem={aviso} />

      {a ? (
        <>
          <BlocoDaListagem
            id="titulo-indicacoes"
            titulo="Indicações"
            cadastro={{
              rotulo: 'Indicar pessoa',
              href: `/autorizacoes/${id}/indicar`,
              permitido: indica && !a.encerradaEm,
            }}
          >
            {a.indicacoes.length === 0 ? <p>Nenhuma pessoa indicada ainda.</p> : null}
            {a.indicacoes.length > 0 ? (
              <div className="mn-table-wrap">
                <table className="mn-table">
                  <caption className="mn-visually-hidden">Pessoas indicadas</caption>
                  <thead>
                    <tr>
                      <th scope="col">Pessoa</th>
                      <th scope="col">Situação</th>
                      <th scope="col">Ações</th>
                    </tr>
                  </thead>
                  <tbody>{a.indicacoes.map(linha)}</tbody>
                </table>
              </div>
            ) : null}
          </BlocoDaListagem>

          {podeUsar(eu, 'aprovar_mudanca_autorizacao') ? (
            <MudancasDaAutorizacao autorizacao={a} aoMudar={recarregar} />
          ) : null}
        </>
      ) : null}
    </>
  );
}
