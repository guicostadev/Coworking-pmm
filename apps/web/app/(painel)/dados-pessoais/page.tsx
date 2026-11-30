'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { TIPOS_REQUISICAO_DADOS, type TipoRequisicaoDados } from '@coworking/contratos';
import { mensagemDeErro } from '../../../src/api-cliente';
import {
  autorizarImagem,
  exportarDados,
  imagemDaPessoa,
  registrarRequisicao,
  requisicoesDaPessoa,
  revogarImagem,
  ROTULO_REQUISICAO,
  type ImagemDaPessoa,
  type Requisicao,
} from '../../../src/api-cliente/lgpd';
import type { Pessoa } from '../../../src/api-cliente/pessoas';
import { podeUsar, useEu } from '../../../src/painel/EuContexto';
import { brData } from '../../../src/pessoas/SituacaoDeAcesso';
import { Alerta } from '../../../src/ui/Alerta';
import { CabecalhoDePagina } from '../../../src/ui/CabecalhoDePagina';
import { Campo } from '../../../src/ui/Campo';
import { EscolhaDePessoa } from '../../../src/ui/EscolhaDePessoa';
import { Selecao } from '../../../src/ui/Selecao';

function baixarJson(pessoaId: string, dados: unknown) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' }),
  );
  const a = document.createElement('a');
  a.href = url;
  a.download = `dados-pessoais-${pessoaId}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function DadosPessoais() {
  const eu = useEu();
  const [pessoa, setPessoa] = useState<Pessoa | null>(null);
  const [imagem, setImagem] = useState<ImagemDaPessoa | null>(null);
  const [requisicoes, setRequisicoes] = useState<Requisicao[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [dataImagem, setDataImagem] = useState('');
  const [tipo, setTipo] = useState<TipoRequisicaoDados>('ACESSO');
  const [protocolo, setProtocolo] = useState('');
  const [solicitante, setSolicitante] = useState('');

  const gerenciaImagem = podeUsar(eu, 'registrar_autorizacao_imagem');
  const exporta = podeUsar(eu, 'exportar_dados_pessoais');

  async function carregar(p: Pessoa) {
    setImagem(await imagemDaPessoa(p.id));
    setRequisicoes(exporta ? await requisicoesDaPessoa(p.id) : []);
  }
  async function escolher(p: Pessoa | null) {
    setErro(null);
    setAviso(null);
    setPessoa(p);
    if (!p) return;
    try {
      await carregar(p);
    } catch (e) {
      setErro(mensagemDeErro(e));
    }
  }
  async function executar(acao: () => Promise<string | void>) {
    setErro(null);
    setAviso(null);
    try {
      const texto = await acao();
      if (texto) setAviso(texto);
      if (pessoa) await carregar(pessoa);
    } catch (e) {
      setErro(mensagemDeErro(e));
    }
  }

  function autorizar(e: FormEvent) {
    e.preventDefault();
    if (!pessoa) return;
    void executar(async () => {
      await autorizarImagem(pessoa.id, dataImagem);
      return 'Autorização de imagem registrada.';
    });
  }
  function requisitar(e: FormEvent) {
    e.preventDefault();
    if (!pessoa) return;
    void executar(async () => {
      await registrarRequisicao({ pessoaId: pessoa.id, tipo, protocolo, solicitante });
      setProtocolo('');
      setSolicitante('');
      return 'Requisição registrada.';
    });
  }

  return (
    <>
      <CabecalhoDePagina
        titulo="Dados pessoais"
        descricao="Autorização de uso de imagem, requisições do titular e exportação dos dados."
      />
      <p>
        <Link href="/dados-pessoais/sem-imagem">Quem não autoriza o uso de imagem</Link>
      </p>
      {erro ? <Alerta>{erro}</Alerta> : null}
      {aviso ? (
        <div role="status" className="mn-alert mn-alert-success">
          <div className="mn-alert-body">{aviso}</div>
        </div>
      ) : null}
      <EscolhaDePessoa
        prefixo="lgpd"
        rotulo="Pessoa"
        aoEscolher={(p) => void escolher(p)}
        aoErro={setErro}
      />

      {pessoa && imagem ? (
        <section className="app-bloco" aria-labelledby="titulo-imagem">
          <h2 id="titulo-imagem" className="mn-h2">
            Uso de imagem de {pessoa.nome}
          </h2>
          <p>
            <span
              className={`mn-badge ${imagem.vigente ? 'mn-badge-success' : 'mn-badge-warning'}`}
            >
              {imagem.vigente
                ? `Autoriza desde ${brData(imagem.vigente.autorizadaEm)}`
                : 'Não autoriza'}
            </span>
          </p>
          {gerenciaImagem && !imagem.vigente ? (
            <form
              className="mn-form"
              onSubmit={autorizar}
              aria-label="Registrar autorização de imagem"
            >
              <Campo
                id="img-data"
                rotulo="Data da autorização"
                type="date"
                required
                value={dataImagem}
                onChange={(e) => setDataImagem(e.target.value)}
              />
              <div className="mn-form-actions">
                <button type="submit" className="mn-btn mn-btn-primary">
                  Registrar autorização
                </button>
              </div>
            </form>
          ) : null}
          {gerenciaImagem && imagem.vigente ? (
            <button
              type="button"
              className="mn-btn mn-btn-outline-danger"
              onClick={() =>
                void executar(async () => {
                  await revogarImagem(pessoa.id);
                  return 'Autorização de imagem revogada.';
                })
              }
            >
              Revogar autorização
            </button>
          ) : null}
          {imagem.historico.length > 0 ? (
            <div className="mn-table-wrap">
              <table className="mn-table">
                <caption className="mn-visually-hidden">
                  Histórico de autorizações de imagem
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Autorizada em</th>
                    <th scope="col">Revogada em</th>
                  </tr>
                </thead>
                <tbody>
                  {imagem.historico.map((h) => (
                    <tr key={h.id}>
                      <td>{brData(h.autorizadaEm)}</td>
                      <td>{h.revogadaEm ? brData(h.revogadaEm) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </section>
      ) : null}

      {pessoa && exporta ? (
        <section className="app-bloco" aria-labelledby="titulo-requisicoes">
          <h2 id="titulo-requisicoes" className="mn-h2">
            Requisições do titular
          </h2>
          <form className="mn-card mn-form" onSubmit={requisitar} aria-label="Registrar requisição">
            <Selecao
              id="req-tipo"
              rotulo="Tipo de requisição"
              value={tipo}
              onChange={(e) => setTipo(e.target.value as TipoRequisicaoDados)}
              opcoes={TIPOS_REQUISICAO_DADOS.map((t) => ({
                valor: t,
                rotulo: ROTULO_REQUISICAO[t]!,
              }))}
            />
            <Campo
              id="req-protocolo"
              rotulo="Número do protocolo"
              required
              maxLength={60}
              value={protocolo}
              onChange={(e) => setProtocolo(e.target.value)}
            />
            <Campo
              id="req-solicitante"
              rotulo="Quem solicitou"
              required
              maxLength={150}
              value={solicitante}
              onChange={(e) => setSolicitante(e.target.value)}
            />
            <div className="mn-form-actions">
              <button type="submit" className="mn-btn mn-btn-primary">
                Registrar requisição
              </button>
            </div>
          </form>
          {requisicoes.length === 0 ? <p>Nenhuma requisição registrada para esta pessoa.</p> : null}
          {requisicoes.length > 0 ? (
            <div className="mn-table-wrap">
              <table className="mn-table">
                <caption className="mn-visually-hidden">Requisições da pessoa</caption>
                <thead>
                  <tr>
                    <th scope="col">Protocolo</th>
                    <th scope="col">Tipo</th>
                    <th scope="col">Solicitante</th>
                    <th scope="col">Registrada em</th>
                    <th scope="col">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {requisicoes.map((r) => (
                    <tr key={r.requisicaoId}>
                      <td>{r.protocolo}</td>
                      <td>{ROTULO_REQUISICAO[r.tipo] ?? r.tipo}</td>
                      <td>{r.solicitante}</td>
                      <td>{brData(r.registradaEm)}</td>
                      <td>
                        <button
                          type="button"
                          className="mn-btn mn-btn-sm mn-btn-outline"
                          aria-label={`Exportar dados do protocolo ${r.protocolo}`}
                          onClick={() =>
                            void executar(async () => {
                              baixarJson(pessoa.id, await exportarDados(pessoa.id, r.requisicaoId));
                              return `Exportação gerada para o protocolo ${r.protocolo} e registrada no log.`;
                            })
                          }
                        >
                          Exportar dados (JSON)
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </section>
      ) : null}
    </>
  );
}
