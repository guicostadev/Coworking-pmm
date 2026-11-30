'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { mensagemDeErro } from '../../../../src/api-cliente';
import {
  desligarVinculo,
  listarPessoas,
  obterOrganizacao,
  TIPOS_ORG,
  vincularPessoa,
  type Pessoa,
} from '../../../../src/api-cliente/pessoas';
import { podeUsar, useEu } from '../../../../src/painel/EuContexto';
import { AlertaDeHistorico } from '../../../../src/pessoas/AlertaDeHistorico';
import { brData } from '../../../../src/pessoas/SituacaoDeAcesso';
import { Alerta } from '../../../../src/ui/Alerta';
import { CabecalhoDePagina } from '../../../../src/ui/CabecalhoDePagina';
import { Campo } from '../../../../src/ui/Campo';
import { Selecao } from '../../../../src/ui/Selecao';
import { useCarregar } from '../../../../src/ui/useCarregar';

export default function FichaDaOrganizacao() {
  const { id } = useParams<{ id: string }>();
  const eu = useEu();
  const { dados: o, erro: erroCarga, recarregar } = useCarregar(() => obterOrganizacao(id));
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [termo, setTermo] = useState('');
  const [achadas, setAchadas] = useState<Pessoa[] | null>(null);
  const [pessoaId, setPessoaId] = useState('');
  const [papel, setPapel] = useState<'RESPONSAVEL' | 'INTEGRANTE'>('RESPONSAVEL');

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

  async function procurar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    try {
      setAchadas((await listarPessoas({ busca: termo.trim() })).itens);
      setPessoaId('');
    } catch (e2) {
      setErro(mensagemDeErro(e2));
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
      />
      {mensagem ? <Alerta>{mensagem}</Alerta> : null}
      {aviso ? (
        <div role="status" className="mn-alert mn-alert-success">
          <div className="mn-alert-body">{aviso}</div>
        </div>
      ) : null}

      {o ? <AlertaDeHistorico historico={o.alertaHistorico} sujeito="organização" /> : null}

      {o ? (
        <>
          <section className="app-bloco" aria-labelledby="titulo-vinculos-org">
            <h2 id="titulo-vinculos-org" className="mn-h2">
              Pessoas vinculadas
            </h2>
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
          </section>

          {edita ? (
            <section className="app-bloco" aria-labelledby="titulo-vincular">
              <h2 id="titulo-vincular" className="mn-h2">
                Vincular pessoa
              </h2>
              <form
                className="mn-form"
                onSubmit={procurar}
                role="search"
                aria-label="Buscar pessoa para vincular"
              >
                <Campo
                  id="vinc-busca"
                  rotulo="Nome, e-mail ou projeto da pessoa"
                  value={termo}
                  onChange={(e) => setTermo(e.target.value)}
                />
                <div className="mn-form-actions">
                  <button type="submit" className="mn-btn mn-btn-secondary">
                    Procurar
                  </button>
                </div>
              </form>
              {achadas && achadas.length === 0 ? <p>Nenhuma pessoa encontrada.</p> : null}
              {achadas && achadas.length > 0 ? (
                <form
                  className="mn-form"
                  aria-label="Vincular pessoa escolhida"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void executar(() => vincularPessoa(o.id, pessoaId, papel), 'Pessoa vinculada.');
                  }}
                >
                  <Selecao
                    id="vinc-pessoa"
                    rotulo="Pessoa"
                    vazio="Escolha a pessoa"
                    required
                    value={pessoaId}
                    onChange={(e) => setPessoaId(e.target.value)}
                    opcoes={achadas.map((p) => ({
                      valor: p.id,
                      rotulo: `${p.nome} (${p.cpfMascarado})`,
                    }))}
                  />
                  <Selecao
                    id="vinc-papel"
                    rotulo="Papel"
                    value={papel}
                    onChange={(e) => setPapel(e.target.value as 'RESPONSAVEL' | 'INTEGRANTE')}
                    opcoes={[
                      { valor: 'RESPONSAVEL', rotulo: 'Responsável' },
                      { valor: 'INTEGRANTE', rotulo: 'Integrante' },
                    ]}
                  />
                  <div className="mn-form-actions">
                    <button type="submit" className="mn-btn mn-btn-primary">
                      Vincular
                    </button>
                  </div>
                </form>
              ) : null}
            </section>
          ) : null}
        </>
      ) : null}
    </>
  );
}
