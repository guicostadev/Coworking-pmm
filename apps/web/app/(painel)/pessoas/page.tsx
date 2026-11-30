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
import { CabecalhoDePagina } from '../../../src/ui/CabecalhoDePagina';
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

  return (
    <>
      <CabecalhoDePagina
        titulo="Pessoas"
        descricao="Busque por nome, CPF, e-mail ou projeto. O CPF aparece sempre mascarado."
      />
      {podeUsar(eu, 'cadastrar_pessoas') ? (
        <p>
          <Link className="mn-btn mn-btn-primary" href="/pessoas/nova">
            Cadastrar pessoa
          </Link>
        </p>
      ) : null}
      {erro ? <Alerta>{erro}</Alerta> : null}
      <form className="mn-form" onSubmit={enviar} role="search" aria-label="Buscar pessoas">
        <Campo
          id="busca"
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
        <div className="mn-form-actions">
          <button type="submit" className="mn-btn mn-btn-primary">
            Buscar
          </button>
        </div>
      </form>

      <div className="mn-bloco" aria-live="polite">
        {resultado && resultado.itens.length === 0 ? <p>Nenhuma pessoa encontrada.</p> : null}
        {resultado && resultado.itens.length > 0 ? (
          <>
            <div className="mn-table-wrap">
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
                      <td>
                        <Link href={`/pessoas/${p.id}`}>{p.nome}</Link>
                      </td>
                      <td>{p.cpfMascarado}</td>
                      <td>{PERFIS[p.perfil] ?? p.perfil}</td>
                      <td>
                        <SituacaoDeAcesso pessoa={p} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>
              {resultado.total} resultado(s).{' '}
              {pagina > 1 ? (
                <button
                  type="button"
                  className="mn-btn mn-btn-sm mn-btn-outline"
                  onClick={() => consultar(pagina - 1)}
                >
                  Página anterior
                </button>
              ) : null}{' '}
              {pagina * 20 < resultado.total ? (
                <button
                  type="button"
                  className="mn-btn mn-btn-sm mn-btn-outline"
                  onClick={() => consultar(pagina + 1)}
                >
                  Próxima página
                </button>
              ) : null}
            </p>
          </>
        ) : null}
      </div>
    </>
  );
}
