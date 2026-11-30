'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { listarOrganizacoes, TIPOS_ORG } from '../../../src/api-cliente/pessoas';
import { podeUsar, useEu } from '../../../src/painel/EuContexto';
import { Alerta } from '../../../src/ui/Alerta';
import { AvisoDeSucesso } from '../../../src/ui/AvisoDeSucesso';
import { BlocoDaListagem } from '../../../src/ui/BlocoDaListagem';
import { CabecalhoDePagina } from '../../../src/ui/CabecalhoDePagina';
import { Campo } from '../../../src/ui/Campo';
import { EstadoVazio } from '../../../src/ui/EstadoVazio';
import { Filtros } from '../../../src/ui/Filtros';
import { useCarregar } from '../../../src/ui/useCarregar';

export default function Organizacoes() {
  const eu = useEu();
  const [busca, setBusca] = useState('');
  const { dados, erro, recarregar } = useCarregar(() => listarOrganizacoes(busca.trim()));

  return (
    <>
      <CabecalhoDePagina
        titulo="Organizações"
        descricao="Empresas, startups e instituições. Organização não é usuária: quem entra no espaço são as pessoas vinculadas a ela."
      />
      <AvisoDeSucesso />
      {erro ? <Alerta>{erro}</Alerta> : null}
      <Filtros
        rotulo="Buscar organizações"
        aoEnviar={(e: FormEvent) => {
          e.preventDefault();
          void recarregar();
        }}
        aoLimpar={() => {
          setBusca('');
        }}
      >
        <Campo
          id="busca-org"
          grupo="is-wide"
          rotulo="Razão social, nome fantasia, CNPJ ou projeto"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
      </Filtros>
      <BlocoDaListagem
        id="lista-organizacoes"
        titulo="Organizações cadastradas"
        cadastro={{
          rotulo: 'Cadastrar organização',
          href: '/organizacoes/nova',
          permitido: podeUsar(eu, 'cadastrar_pessoas'),
        }}
      >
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
      </BlocoDaListagem>
    </>
  );
}
