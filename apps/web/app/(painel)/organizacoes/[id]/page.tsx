'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { mensagemDeErro } from '../../../../src/api-cliente';
import { desligarVinculo, obterOrganizacao, TIPOS_ORG } from '../../../../src/api-cliente/pessoas';
import { podeUsar, useEu } from '../../../../src/painel/EuContexto';
import { AlertaDeHistorico } from '../../../../src/pessoas/AlertaDeHistorico';
import { brData } from '../../../../src/pessoas/SituacaoDeAcesso';
import { Alerta } from '../../../../src/ui/Alerta';
import { AvisoDeSucesso } from '../../../../src/ui/AvisoDeSucesso';
import { BlocoDaListagem } from '../../../../src/ui/BlocoDaListagem';
import { CabecalhoDePagina } from '../../../../src/ui/CabecalhoDePagina';
import { useCarregar } from '../../../../src/ui/useCarregar';

export default function FichaDaOrganizacao() {
  const { id } = useParams<{ id: string }>();
  const eu = useEu();
  const { dados: o, erro: erroCarga, recarregar } = useCarregar(() => obterOrganizacao(id));
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  async function executar(acao: () => Promise<unknown>, texto: string) {
    setErro(null);
    setAviso(null);
    try {
      await acao();
      setAviso(texto);
      await recarregar();
    } catch (e) {
      setErro(mensagemDeErro(e));
    }
  }

  const ativos = o?.vinculos.filter((v) => !v.fim) ?? [];
  const encerrados = o?.vinculos.filter((v) => v.fim) ?? [];
  const mensagem = erro ?? erroCarga;
  const edita = podeUsar(eu, 'cadastrar_pessoas');

  return (
    <>
      <CabecalhoDePagina
        titulo={o ? o.razaoSocial : 'Organização'}
        trilha={[
          { rotulo: 'Início', href: '/painel' },
          { rotulo: 'Organizações', href: '/organizacoes' },
          { rotulo: o ? o.razaoSocial : 'Organização' },
        ]}
        descricao={o ? `${TIPOS_ORG[o.tipo]} · CNPJ ${o.cnpj}` : undefined}
        acao={
          edita && podeUsar(eu, 'ver_ficha_completa') ? (
            <Link className="mn-btn mn-btn-outline" href={`/organizacoes/${id}/editar`}>
              Editar organização
            </Link>
          ) : null
        }
      />
      {mensagem ? <Alerta>{mensagem}</Alerta> : null}
      <AvisoDeSucesso mensagem={aviso} />

      {o ? <AlertaDeHistorico historico={o.alertaHistorico} sujeito="organização" /> : null}

      {o ? (
        <>
          <BlocoDaListagem
            id="titulo-vinculos-org"
            titulo="Pessoas vinculadas"
            cadastro={{
              rotulo: 'Vincular pessoa',
              href: `/organizacoes/${id}/vincular`,
              permitido: edita,
            }}
          >
            {ativos.length === 0 ? <p>Nenhuma pessoa vinculada.</p> : null}
            {ativos.length > 0 ? (
              <div className="mn-table-wrap">
                <table className="mn-table">
                  <caption className="mn-visually-hidden">Vínculos em vigor</caption>
                  <thead>
                    <tr>
                      <th scope="col">Pessoa</th>
                      <th scope="col">Papel</th>
                      <th scope="col">Desde</th>
                      {edita ? <th scope="col">Ações</th> : null}
                    </tr>
                  </thead>
                  <tbody>
                    {ativos.map((v) => (
                      <tr key={v.id}>
                        <td>
                          <Link href={`/pessoas/${v.pessoaId}`}>{v.pessoaNome}</Link>
                        </td>
                        <td>{v.papel === 'RESPONSAVEL' ? 'Responsável' : 'Integrante'}</td>
                        <td>{brData(v.inicio)}</td>
                        {edita ? (
                          <td>
                            <button
                              type="button"
                              className="mn-btn mn-btn-sm mn-btn-outline-danger"
                              aria-label={`Desligar ${v.pessoaNome}`}
                              onClick={() =>
                                executar(() => desligarVinculo(o.id, v.id), 'Vínculo encerrado.')
                              }
                            >
                              Desligar
                            </button>
                          </td>
                        ) : null}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
            {encerrados.length > 0 ? (
              <p className="mn-form-hint">
                Vínculos encerrados:{' '}
                {encerrados.map((v) => `${v.pessoaNome} (até ${brData(v.fim!)})`).join('; ')}.
              </p>
            ) : null}
          </BlocoDaListagem>
        </>
      ) : null}
    </>
  );
}
