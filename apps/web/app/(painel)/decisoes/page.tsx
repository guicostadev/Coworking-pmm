'use client';

import { useState, type FormEvent } from 'react';
import { mensagemDeErro } from '../../../src/api-cliente';
import { obterAutorizacao, situacaoDaPessoa } from '../../../src/api-cliente/autorizacoes';
import {
  decisoesDaPessoa,
  julgarRecurso,
  registrarDecisao,
  registrarRecurso,
  ROTULO_DECISAO,
  type Decisao,
  type TipoDecisao,
} from '../../../src/api-cliente/decisoes';
import type { Pessoa } from '../../../src/api-cliente/pessoas';
import { brData } from '../../../src/pessoas/SituacaoDeAcesso';
import { Alerta } from '../../../src/ui/Alerta';
import { CabecalhoDePagina } from '../../../src/ui/CabecalhoDePagina';
import { Campo } from '../../../src/ui/Campo';
import { EscolhaDePessoa } from '../../../src/ui/EscolhaDePessoa';
import { Selecao } from '../../../src/ui/Selecao';

interface Contexto {
  pessoa: Pessoa;
  autorizacaoId: string | null;
  indicacaoId: string | null;
  decisoes: Decisao[];
}

function resumoDoRecurso(d: Decisao): string {
  if (!d.recurso) return d.prazoRecursoAte ? `Recurso até ${brData(d.prazoRecursoAte)}` : '—';
  const r = d.recurso;
  const base = `Recurso protocolado em ${r.protocoladoEm ? brData(r.protocoladoEm) : '—'}${r.foraDoPrazo ? ' (fora do prazo)' : ''}`;
  if (r.resultado === 'PROVIDO') return `${base}: provido`;
  if (r.resultado === 'NAO_PROVIDO') return `${base}: não provido`;
  return `${base}: aguardando julgamento`;
}

export default function Decisoes() {
  const [ctx, setCtx] = useState<Contexto | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const [tipo, setTipo] = useState<TipoDecisao>('ADVERTENCIA');
  const [processoSei, setProcessoSei] = useState('');
  const [autoridade, setAutoridade] = useState('');
  const [dataDecisao, setDataDecisao] = useState('');
  const [fundamentacao, setFundamentacao] = useState('');
  const [efeitoInicio, setEfeitoInicio] = useState('');
  const [dias, setDias] = useState('');
  const [intimacaoEm, setIntimacaoEm] = useState('');

  const [recursoDe, setRecursoDe] = useState<string | null>(null);
  const [seiRecurso, setSeiRecurso] = useState('');
  const [protocolo, setProtocolo] = useState('');
  const [julgando, setJulgando] = useState<string | null>(null);
  const [resultado, setResultado] = useState<'PROVIDO' | 'NAO_PROVIDO'>('PROVIDO');
  const [dataJulgamento, setDataJulgamento] = useState('');
  const [fundJulgamento, setFundJulgamento] = useState('');

  async function carregar(pessoa: Pessoa) {
    const [situacao, decisoes] = await Promise.all([
      situacaoDaPessoa(pessoa.id),
      decisoesDaPessoa(pessoa.id),
    ]);
    let indicacaoId: string | null = null;
    if (situacao.autorizacaoId) {
      const a = await obterAutorizacao(situacao.autorizacaoId);
      indicacaoId = a.indicacoes.find((i) => i.pessoaId === pessoa.id)?.id ?? null;
    }
    setCtx({ pessoa, autorizacaoId: situacao.autorizacaoId ?? null, indicacaoId, decisoes });
  }

  async function escolher(p: Pessoa | null) {
    setErro(null);
    setAviso(null);
    if (!p) {
      setCtx(null);
      return;
    }
    try {
      await carregar(p);
    } catch (e) {
      setCtx(null);
      setErro(mensagemDeErro(e));
    }
  }

  async function executar(acao: () => Promise<string | void>, limpar: () => void) {
    setErro(null);
    setAviso(null);
    try {
      const texto = await acao();
      if (texto) setAviso(texto);
      limpar();
      if (ctx) await carregar(ctx.pessoa);
    } catch (e) {
      setErro(mensagemDeErro(e));
    }
  }

  function registrar(e: FormEvent) {
    e.preventDefault();
    if (!ctx) return;
    const alvo =
      tipo === 'REVOGACAO'
        ? { autorizacaoId: ctx.autorizacaoId ?? undefined }
        : { indicacaoId: ctx.indicacaoId ?? undefined };
    void executar(
      async () => {
        await registrarDecisao({
          tipo,
          alvo,
          processoSei,
          autoridade,
          dataDecisao: dataDecisao || undefined,
          fundamentacao,
          efeitoInicio: tipo !== 'ADVERTENCIA' && efeitoInicio ? efeitoInicio : undefined,
          suspensaoDias: tipo === 'SUSPENSAO' && dias ? Number(dias) : undefined,
          intimacaoEm: tipo === 'DESCREDENCIAMENTO' && intimacaoEm ? intimacaoEm : undefined,
        });
        return `${ROTULO_DECISAO[tipo]} registrada.`;
      },
      () => {
        setProcessoSei('');
        setAutoridade('');
        setDataDecisao('');
        setFundamentacao('');
        setEfeitoInicio('');
        setDias('');
        setIntimacaoEm('');
      },
    );
  }

  return (
    <>
      <CabecalhoDePagina
        titulo="Decisões administrativas"
        descricao="Advertência, suspensão, descredenciamento e revogação, com recurso. O efeito no acesso é imediato."
      />
      {erro ? <Alerta>{erro}</Alerta> : null}
      {aviso ? (
        <div role="status" className="mn-alert mn-alert-success">
          <div className="mn-alert-body">{aviso}</div>
        </div>
      ) : null}

      <EscolhaDePessoa
        prefixo="decisao"
        rotulo="Pessoa"
        aoEscolher={(p) => void escolher(p)}
        aoErro={setErro}
      />

      {ctx ? (
        <>
          <section className="app-bloco" aria-labelledby="titulo-historico">
            <h2 id="titulo-historico" className="mn-h2">
              Histórico de {ctx.pessoa.nome}
            </h2>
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
                          {d.tipo === 'DESCREDENCIAMENTO' && !d.recurso ? (
                            <button
                              type="button"
                              className="mn-btn mn-btn-sm mn-btn-outline"
                              onClick={() => setRecursoDe(d.id)}
                            >
                              Registrar recurso
                            </button>
                          ) : null}
                          {d.recurso?.resultado === 'PENDENTE' ? (
                            <button
                              type="button"
                              className="mn-btn mn-btn-sm mn-btn-outline"
                              onClick={() => setJulgando(d.id)}
                            >
                              Julgar recurso
                            </button>
                          ) : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}

            {recursoDe ? (
              <form
                className="mn-form"
                aria-label="Registrar recurso"
                onSubmit={(e) => {
                  e.preventDefault();
                  void executar(
                    async () => {
                      const r = await registrarRecurso(recursoDe, {
                        processoSei: seiRecurso,
                        protocoladoEm: protocolo,
                      });
                      return r.aviso ?? 'Recurso registrado.';
                    },
                    () => {
                      setRecursoDe(null);
                      setSeiRecurso('');
                      setProtocolo('');
                    },
                  );
                }}
              >
                <Campo
                  id="rec-sei"
                  rotulo="Processo SEI do recurso"
                  required
                  maxLength={30}
                  value={seiRecurso}
                  onChange={(e) => setSeiRecurso(e.target.value)}
                />
                <Campo
                  id="rec-data"
                  rotulo="Protocolado em"
                  type="date"
                  required
                  value={protocolo}
                  onChange={(e) => setProtocolo(e.target.value)}
                />
                <div className="mn-form-actions">
                  <button
                    type="button"
                    className="mn-btn mn-btn-outline"
                    onClick={() => setRecursoDe(null)}
                  >
                    Cancelar
                  </button>
                  <button type="submit" className="mn-btn mn-btn-primary">
                    Salvar recurso
                  </button>
                </div>
              </form>
            ) : null}

            {julgando ? (
              <form
                className="mn-form"
                aria-label="Julgar recurso"
                onSubmit={(e) => {
                  e.preventDefault();
                  void executar(
                    async () => {
                      const r = await julgarRecurso(julgando, {
                        resultado,
                        dataDecisao: dataJulgamento,
                        fundamentacao: fundJulgamento,
                      });
                      return r.restabelecida
                        ? 'Recurso provido: a vaga e o acesso foram restabelecidos.'
                        : 'Resultado do recurso registrado.';
                    },
                    () => {
                      setJulgando(null);
                      setFundJulgamento('');
                      setDataJulgamento('');
                    },
                  );
                }}
              >
                <Selecao
                  id="jul-resultado"
                  rotulo="Resultado do recurso"
                  value={resultado}
                  onChange={(e) => setResultado(e.target.value as 'PROVIDO' | 'NAO_PROVIDO')}
                  opcoes={[
                    { valor: 'PROVIDO', rotulo: 'Provido' },
                    { valor: 'NAO_PROVIDO', rotulo: 'Não provido' },
                  ]}
                />
                <Campo
                  id="jul-data"
                  rotulo="Data do julgamento"
                  type="date"
                  required
                  value={dataJulgamento}
                  onChange={(e) => setDataJulgamento(e.target.value)}
                />
                <Campo
                  id="jul-fund"
                  rotulo="Fundamentação do julgamento"
                  required
                  maxLength={1000}
                  value={fundJulgamento}
                  onChange={(e) => setFundJulgamento(e.target.value)}
                />
                <div className="mn-form-actions">
                  <button
                    type="button"
                    className="mn-btn mn-btn-outline"
                    onClick={() => setJulgando(null)}
                  >
                    Cancelar
                  </button>
                  <button type="submit" className="mn-btn mn-btn-primary">
                    Registrar julgamento
                  </button>
                </div>
              </form>
            ) : null}
          </section>

          <section className="app-bloco" aria-labelledby="titulo-nova">
            <h2 id="titulo-nova" className="mn-h2">
              Registrar decisão
            </h2>
            {!ctx.indicacaoId ? (
              <p>
                Esta pessoa não tem indicação em autorização, então só há histórico para consultar.
              </p>
            ) : (
              <form className="mn-card mn-form" onSubmit={registrar} aria-label="Nova decisão">
                <Selecao
                  id="dec-tipo"
                  rotulo="Tipo de decisão"
                  value={tipo}
                  onChange={(e) => setTipo(e.target.value as TipoDecisao)}
                  opcoes={(Object.keys(ROTULO_DECISAO) as TipoDecisao[]).map((t) => ({
                    valor: t,
                    rotulo: ROTULO_DECISAO[t],
                  }))}
                />
                <Campo
                  id="dec-sei"
                  rotulo="Processo SEI"
                  required
                  maxLength={30}
                  value={processoSei}
                  onChange={(e) => setProcessoSei(e.target.value)}
                />
                <Campo
                  id="dec-autoridade"
                  rotulo="Autoridade"
                  required
                  maxLength={120}
                  value={autoridade}
                  onChange={(e) => setAutoridade(e.target.value)}
                />
                <Campo
                  id="dec-data"
                  rotulo="Data da decisão"
                  type="date"
                  required
                  value={dataDecisao}
                  onChange={(e) => setDataDecisao(e.target.value)}
                />
                <Campo
                  id="dec-fund"
                  rotulo="Fundamentação"
                  required
                  maxLength={1000}
                  value={fundamentacao}
                  onChange={(e) => setFundamentacao(e.target.value)}
                />
                {tipo === 'SUSPENSAO' ? (
                  <Campo
                    id="dec-dias"
                    rotulo="Dias de suspensão"
                    ajuda="De 5 a 30 dias."
                    type="number"
                    min={1}
                    value={dias}
                    onChange={(e) => setDias(e.target.value)}
                  />
                ) : null}
                {tipo !== 'ADVERTENCIA' ? (
                  <Campo
                    id="dec-efeito"
                    rotulo="Início do efeito"
                    ajuda="Data em que a decisão passa a valer."
                    type="date"
                    required
                    value={efeitoInicio}
                    onChange={(e) => setEfeitoInicio(e.target.value)}
                  />
                ) : null}
                {tipo === 'DESCREDENCIAMENTO' ? (
                  <Campo
                    id="dec-intimacao"
                    rotulo="Data da intimação (opcional)"
                    ajuda="Sem data, vale a data da decisão."
                    type="date"
                    value={intimacaoEm}
                    onChange={(e) => setIntimacaoEm(e.target.value)}
                  />
                ) : null}
                <div className="mn-form-actions">
                  <button type="submit" className="mn-btn mn-btn-primary">
                    Registrar decisão
                  </button>
                </div>
              </form>
            )}
          </section>
        </>
      ) : null}
    </>
  );
}
