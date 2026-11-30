'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { mensagemDeErro } from '../../../../src/api-cliente';
import {
  decidirIndicacao,
  indicarPessoa,
  obterAutorizacao,
  ROTULO_INDICACAO,
  type Indicacao,
} from '../../../../src/api-cliente/autorizacoes';
import type { Pessoa } from '../../../../src/api-cliente/pessoas';
import { podeUsar, useEu } from '../../../../src/painel/EuContexto';
import { brData } from '../../../../src/pessoas/SituacaoDeAcesso';
import { Alerta } from '../../../../src/ui/Alerta';
import { CabecalhoDePagina } from '../../../../src/ui/CabecalhoDePagina';
import { Campo } from '../../../../src/ui/Campo';
import { EscolhaDePessoa } from '../../../../src/ui/EscolhaDePessoa';
import { AceiteDaIndicacao } from '../../../../src/autorizacoes/AceiteDaIndicacao';
import { MudancasDaAutorizacao } from '../../../../src/autorizacoes/MudancasDaAutorizacao';
import { useCarregar } from '../../../../src/ui/useCarregar';

export default function DetalheDaAutorizacao() {
  const { id } = useParams<{ id: string }>();
  const eu = useEu();
  const { dados: a, erro: erroCarga, recarregar } = useCarregar(() => obterAutorizacao(id));
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [pessoa, setPessoa] = useState<Pessoa | null>(null);
  const [recusando, setRecusando] = useState<string | null>(null);
  const [motivo, setMotivo] = useState('');
  const [versao, setVersao] = useState(0);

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

  async function indicar(e: FormEvent) {
    e.preventDefault();
    if (!pessoa) {
      setErro('Escolha a pessoa a indicar.');
      return;
    }
    await executar(
      () => indicarPessoa(id, pessoa.id),
      'Pessoa indicada. Agora o Autorizador decide.',
    );
    setPessoa(null);
    setVersao((v) => v + 1); // limpa a busca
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
      {aviso ? (
        <div role="status" className="mn-alert mn-alert-success">
          <div className="mn-alert-body">{aviso}</div>
        </div>
      ) : null}

      {a ? (
        <>
          <section className="app-bloco" aria-labelledby="titulo-indicacoes">
            <h2 id="titulo-indicacoes" className="mn-h2">
              Indicações
            </h2>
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
          </section>

          {indica && !a.encerradaEm ? (
            <section className="app-bloco" aria-labelledby="titulo-indicar">
              <h2 id="titulo-indicar" className="mn-h2">
                Indicar pessoa
              </h2>
              <form className="mn-card mn-form" onSubmit={indicar} aria-label="Indicar pessoa">
                <EscolhaDePessoa
                  key={versao}
                  prefixo="indicar"
                  rotulo="Pessoa a indicar"
                  aoEscolher={setPessoa}
                  aoErro={setErro}
                />
                <div className="mn-form-actions">
                  <button type="submit" className="mn-btn mn-btn-primary">
                    Indicar
                  </button>
                </div>
              </form>
            </section>
          ) : null}
          {podeUsar(eu, 'aprovar_mudanca_autorizacao') ? (
            <MudancasDaAutorizacao autorizacao={a} aoMudar={recarregar} />
          ) : null}
        </>
      ) : null}
    </>
  );
}
