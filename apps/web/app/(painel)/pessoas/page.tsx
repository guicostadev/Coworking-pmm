'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { mensagemDeErro } from '../../../src/api-cliente';
import {
  buscarPessoaPorCpf,
  listarPessoas,
  PERFIS,
  type Pagina,
  type Pessoa,
} from '../../../src/api-cliente/pessoas';
import { podeUsar, useEu } from '../../../src/painel/EuContexto';
import { SituacaoDeAcesso } from '../../../src/pessoas/SituacaoDeAcesso';
import { Alerta } from '../../../src/ui/Alerta';
import { AvisoDeSucesso } from '../../../src/ui/AvisoDeSucesso';
import { BlocoDaListagem } from '../../../src/ui/BlocoDaListagem';
import { CabecalhoDePagina } from '../../../src/ui/CabecalhoDePagina';
import { EstadoVazio } from '../../../src/ui/EstadoVazio';
import { Filtros } from '../../../src/ui/Filtros';
import { Paginacao } from '../../../src/ui/Paginacao';
import { Campo } from '../../../src/ui/Campo';
import { Selecao } from '../../../src/ui/Selecao';

const PARECE_CPF = /^\d{3}\.?\d{3}\.?\d{3}-?\d{2}$/;

export default function Pessoas() {
  const eu = useEu();
  const [busca, setBusca] = useState('');
  const [perfil, setPerfil] = useState('');
  const [acesso, setAcesso] = useState('');
  const [resultado, setResultado] = useState<Pagina<Pessoa> | null>(null);
  const [pagina, setPagina] = useState(1);
  const [erro, setErro] = useState<string | null>(null);

  async function consultar(n: number) {
    setErro(null);
    try {
      const termo = busca.trim();
      // O CPF nunca vai na URL: a busca por CPF usa o corpo da requisição.
      setResultado(
        PARECE_CPF.test(termo)
          ? await buscarPessoaPorCpf(termo)
          : await listarPessoas({ busca: termo, perfil, acesso, pagina: n }),
      );
      setPagina(n);
    } catch (e) {
      setErro(mensagemDeErro(e));
    }
  }
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    void consultar(1);
  };

  const limpar = () => {
    setBusca('');
    setPerfil('');
    setAcesso('');
    setResultado(null);
    setErro(null);
  };

  return (
    <>
      <CabecalhoDePagina
        titulo="Pessoas"
        descricao="Busque por nome, CPF, e-mail ou projeto. O CPF aparece sempre mascarado."
      />
      <AvisoDeSucesso />
      {erro ? <Alerta>{erro}</Alerta> : null}
      <Filtros rotulo="Buscar pessoas" aoEnviar={enviar} aoLimpar={limpar}>
        <Campo
          id="busca"
          grupo="is-wide"
          rotulo="Nome, CPF, e-mail ou projeto"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
        <Selecao
          id="filtro-perfil"
          rotulo="Perfil"
          vazio="Todos"
          value={perfil}
          onChange={(e) => setPerfil(e.target.value)}
          opcoes={Object.entries(PERFIS).map(([valor, rotulo]) => ({ valor, rotulo }))}
        />
        <Selecao
          id="filtro-acesso"
          rotulo="Acesso"
          vazio="Qualquer"
          value={acesso}
          onChange={(e) => setAcesso(e.target.value)}
          opcoes={[
            { valor: 'LIBERADO', rotulo: 'Liberado' },
            { valor: 'SEM_ACESSO', rotulo: 'Sem acesso' },
          ]}
        />
      </Filtros>

      <BlocoDaListagem
        id="lista-pessoas"
        titulo="Pessoas cadastradas"
        cadastro={{
          rotulo: 'Cadastrar pessoa',
          href: '/pessoas/nova',
          permitido: podeUsar(eu, 'cadastrar_pessoas'),
        }}
      >
        <div aria-live="polite" className="mn-stack">
          {resultado && resultado.itens.length === 0 ? (
            <EstadoVazio
              titulo="Nenhuma pessoa encontrada"
              texto="Revise os critérios ou limpe os filtros para ver todas as pessoas."
              acao={
                <button type="button" className="mn-btn mn-btn-outline" onClick={limpar}>
                  Limpar filtros
                </button>
              }
            />
          ) : null}
          {resultado && resultado.itens.length > 0 ? (
            <>
              <div className="mn-table-wrap mn-table-stack">
                <table className="mn-table">
                  <caption className="mn-visually-hidden">Pessoas encontradas</caption>
                  <thead>
                    <tr>
                      <th scope="col">Nome</th>
                      <th scope="col">CPF</th>
                      <th scope="col">Perfil</th>
                      <th scope="col">Situação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {resultado.itens.map((p) => (
                      <tr key={p.id}>
                        <td data-label="Nome">
                          <Link className="mn-link" href={`/pessoas/${p.id}`}>
                            {p.nome}
                          </Link>
                        </td>
                        <td data-label="CPF">{p.cpfMascarado}</td>
                        <td data-label="Perfil">{PERFIS[p.perfil] ?? p.perfil}</td>
                        <td data-label="Situação">
                          <SituacaoDeAcesso pessoa={p} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Paginacao
                pagina={pagina}
                total={resultado.total}
                porPagina={20}
                aoMudar={consultar}
              />
            </>
          ) : null}
        </div>
      </BlocoDaListagem>
    </>
  );
}
