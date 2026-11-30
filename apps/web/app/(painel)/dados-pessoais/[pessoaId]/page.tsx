'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { mensagemDeErro } from '../../../../src/api-cliente';
import {
  exportarDados,
  imagemDaPessoa,
  requisicoesDaPessoa,
  revogarImagem,
  ROTULO_REQUISICAO,
} from '../../../../src/api-cliente/lgpd';
import { obterPessoa } from '../../../../src/api-cliente/pessoas';
import { baixarJson } from '../../../../src/lgpd/baixarJson';
import { podeUsar, useEu } from '../../../../src/painel/EuContexto';
import { brData } from '../../../../src/pessoas/SituacaoDeAcesso';
import { Alerta } from '../../../../src/ui/Alerta';
import { AvisoDeSucesso } from '../../../../src/ui/AvisoDeSucesso';
import { BlocoDaListagem } from '../../../../src/ui/BlocoDaListagem';
import { CabecalhoDePagina } from '../../../../src/ui/CabecalhoDePagina';
import { useCarregar } from '../../../../src/ui/useCarregar';

export default function DadosDaPessoa() {
  const { pessoaId } = useParams<{ pessoaId: string }>();
  const eu = useEu();
  const gerenciaImagem = podeUsar(eu, 'registrar_autorizacao_imagem');
  const exporta = podeUsar(eu, 'exportar_dados_pessoais');
  const pessoa = useCarregar(() => obterPessoa(pessoaId));
  const imagem = useCarregar(() => imagemDaPessoa(pessoaId));
  const requisicoes = useCarregar(async () => (exporta ? requisicoesDaPessoa(pessoaId) : []));
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const nome = pessoa.dados?.nome ?? 'Pessoa';

  async function executar(acao: () => Promise<string | void>) {
    setErro(null);
    setAviso(null);
    try {
      const texto = await acao();
      if (texto) setAviso(texto);
      await imagem.recarregar();
      await requisicoes.recarregar();
    } catch (e) {
      setErro(mensagemDeErro(e));
    }
  }

  const mensagem = erro ?? pessoa.erro ?? imagem.erro ?? requisicoes.erro;
  const vigente = imagem.dados?.vigente;
  return (
    <>
      <CabecalhoDePagina
        titulo={`Dados pessoais de ${nome}`}
        trilha={[
          { rotulo: 'Início', href: '/painel' },
          { rotulo: 'Dados pessoais', href: '/dados-pessoais' },
          { rotulo: nome },
        ]}
      />
      <AvisoDeSucesso mensagem={aviso} />
      {mensagem ? <Alerta>{mensagem}</Alerta> : null}

      {imagem.dados ? (
        <BlocoDaListagem
          id="titulo-imagem"
          titulo={`Uso de imagem de ${nome}`}
          cadastro={{
            rotulo: 'Registrar autorização',
            href: `/dados-pessoais/${pessoaId}/imagem/nova`,
            permitido: gerenciaImagem && !vigente,
          }}
        >
          <p>
            <span className={`mn-badge ${vigente ? 'mn-badge-success' : 'mn-badge-warning'}`}>
              {vigente ? `Autoriza desde ${brData(vigente.autorizadaEm)}` : 'Não autoriza'}
            </span>
          </p>
          {gerenciaImagem && vigente ? (
            <button
              type="button"
              className="mn-btn mn-btn-outline-danger"
              onClick={() =>
                void executar(async () => {
                  await revogarImagem(pessoaId);
                  return 'Autorização de imagem revogada.';
                })
              }
            >
              Revogar autorização
            </button>
          ) : null}
          {imagem.dados.historico.length > 0 ? (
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
                  {imagem.dados.historico.map((h) => (
                    <tr key={h.id}>
                      <td>{brData(h.autorizadaEm)}</td>
                      <td>{h.revogadaEm ? brData(h.revogadaEm) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </BlocoDaListagem>
      ) : null}

      {exporta && requisicoes.dados ? (
        <BlocoDaListagem
          id="titulo-requisicoes"
          titulo="Requisições do titular"
          cadastro={{
            rotulo: 'Registrar requisição',
            href: `/dados-pessoais/${pessoaId}/requisicoes/nova`,
          }}
        >
          {requisicoes.dados.length === 0 ? (
            <p>Nenhuma requisição registrada para esta pessoa.</p>
          ) : (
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
                  {requisicoes.dados.map((r) => (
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
                              baixarJson(pessoaId, await exportarDados(pessoaId, r.requisicaoId));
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
          )}
        </BlocoDaListagem>
      ) : null}
      <p>
        <Link href="/dados-pessoais">Escolher outra pessoa</Link>
      </p>
    </>
  );
}
