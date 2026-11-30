'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { mensagemDeErro } from '../../../src/api-cliente';
import { criarOrganizacao, listarOrganizacoes, TIPOS_ORG } from '../../../src/api-cliente/pessoas';
import { podeUsar, useEu } from '../../../src/painel/EuContexto';
import { Alerta } from '../../../src/ui/Alerta';
import { CabecalhoDePagina } from '../../../src/ui/CabecalhoDePagina';
import { EstadoVazio } from '../../../src/ui/EstadoVazio';
import { Campo } from '../../../src/ui/Campo';
import { Selecao } from '../../../src/ui/Selecao';
import { useCarregar } from '../../../src/ui/useCarregar';

export default function Organizacoes() {
  const eu = useEu();
  const [busca, setBusca] = useState('');
  const {
    dados,
    erro: erroCarga,
    recarregar,
  } = useCarregar(() => listarOrganizacoes(busca.trim()));
  const [erro, setErro] = useState<string | null>(null);
  const [tipo, setTipo] = useState('STARTUP');
  const [cnpj, setCnpj] = useState('');
  const [razaoSocial, setRazaoSocial] = useState('');
  const [nomeFantasia, setNomeFantasia] = useState('');
  const [projetoNome, setProjetoNome] = useState('');

  async function criar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    try {
      await criarOrganizacao({
        tipo,
        cnpj,
        razaoSocial,
        nomeFantasia: nomeFantasia || undefined,
        projetoNome: projetoNome || undefined,
      });
      setCnpj('');
      setRazaoSocial('');
      setNomeFantasia('');
      setProjetoNome('');
      await recarregar();
    } catch (e2) {
      setErro(mensagemDeErro(e2));
    }
  }

  const mensagem = erro ?? erroCarga;
  return (
    <>
      <CabecalhoDePagina
        titulo="Organizações"
        descricao="Empresas, startups e instituições. Organização não é usuária: quem entra no espaço são as pessoas vinculadas a ela."
      />
      {mensagem ? <Alerta>{mensagem}</Alerta> : null}
      <form
        className="mn-form"
        role="search"
        aria-label="Buscar organizações"
        onSubmit={(e) => {
          e.preventDefault();
          void recarregar();
        }}
      >
        <Campo
          id="busca-org"
          rotulo="Razão social, nome fantasia, CNPJ ou projeto"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
        <div className="mn-form-actions">
          <button type="submit" className="mn-btn mn-btn-secondary">
            Buscar
          </button>
        </div>
      </form>
      <div className="app-bloco">
        {dados && dados.itens.length === 0 ? (
          <EstadoVazio titulo="Nenhuma organização encontrada" />
        ) : null}
        {dados && dados.itens.length > 0 ? (
          <div className="mn-table-wrap">
            <table className="mn-table">
              <caption className="mn-visually-hidden">Organizações</caption>
              <thead>
                <tr>
                  <th scope="col">Razão social</th>
                  <th scope="col">Tipo</th>
                  <th scope="col">CNPJ</th>
                  <th scope="col">Responsável</th>
                </tr>
              </thead>
              <tbody>
                {dados.itens.map((o) => (
                  <tr key={o.id}>
                    <td>
                      <Link href={`/organizacoes/${o.id}`}>{o.razaoSocial}</Link>
                    </td>
                    <td>{TIPOS_ORG[o.tipo]}</td>
                    <td>{o.cnpj}</td>
                    <td>{o.responsavel?.pessoaNome ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </div>

      {podeUsar(eu, 'cadastrar_pessoas') ? (
        <section className="app-bloco" aria-labelledby="titulo-nova-org">
          <h2 id="titulo-nova-org" className="mn-h2">
            Cadastrar organização
          </h2>
          <form className="mn-card mn-form" onSubmit={criar} aria-label="Nova organização">
            <Selecao
              id="org-tipo"
              rotulo="Tipo"
              value={tipo}
              onChange={(e) => setTipo(e.target.value)}
              opcoes={Object.entries(TIPOS_ORG).map(([valor, rotulo]) => ({ valor, rotulo }))}
            />
            <Campo
              id="org-cnpj"
              rotulo="CNPJ"
              required
              autoComplete="off"
              value={cnpj}
              onChange={(e) => setCnpj(e.target.value)}
            />
            <Campo
              id="org-razao"
              rotulo="Razão social"
              required
              minLength={2}
              maxLength={150}
              value={razaoSocial}
              onChange={(e) => setRazaoSocial(e.target.value)}
            />
            <Campo
              id="org-fantasia"
              rotulo="Nome fantasia (opcional)"
              maxLength={150}
              value={nomeFantasia}
              onChange={(e) => setNomeFantasia(e.target.value)}
            />
            <Campo
              id="org-projeto"
              rotulo="Projeto (opcional)"
              maxLength={120}
              value={projetoNome}
              onChange={(e) => setProjetoNome(e.target.value)}
            />
            <div className="mn-form-actions">
              <button type="submit" className="mn-btn mn-btn-primary">
                Cadastrar organização
              </button>
            </div>
          </form>
        </section>
      ) : null}
    </>
  );
}
