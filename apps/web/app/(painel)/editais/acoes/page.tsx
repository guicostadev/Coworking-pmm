'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { listarAcoes, listarInstituicoes } from '../../../../src/api-cliente/editais';
import { podeUsar, useEu } from '../../../../src/painel/EuContexto';
import { Alerta } from '../../../../src/ui/Alerta';
import { AvisoDeSucesso } from '../../../../src/ui/AvisoDeSucesso';
import { BlocoDaListagem } from '../../../../src/ui/BlocoDaListagem';
import { ABAS_EDITAIS, CabecalhoDePagina } from '../../../../src/ui/CabecalhoDePagina';
import { Campo } from '../../../../src/ui/Campo';
import { EstadoVazio } from '../../../../src/ui/EstadoVazio';
import { Filtros } from '../../../../src/ui/Filtros';
import { Selecao } from '../../../../src/ui/Selecao';
import { useCarregar } from '../../../../src/ui/useCarregar';

const brData = (iso: string) => iso.split('-').reverse().join('/');

export default function Acoes() {
  const eu = useEu();
  const acoes = useCarregar(listarAcoes);
  const instituicoes = useCarregar(listarInstituicoes);
  const [busca, setBusca] = useState('');
  const [instituicao, setInstituicao] = useState('');
  const [aplicado, setAplicado] = useState({ busca: '', instituicao: '' });

  const nomeInstituicao = (id: string) =>
    instituicoes.dados?.find((o) => o.id === id)?.razaoSocial ?? '—';
  const itens = (acoes.dados?.itens ?? []).filter(
    (a) =>
      (!aplicado.instituicao || a.organizacaoId === aplicado.instituicao) &&
      (!aplicado.busca || a.nome.toLowerCase().includes(aplicado.busca.trim().toLowerCase())),
  );
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    setAplicado({ busca, instituicao });
  };
  const limpar = () => {
    setBusca('');
    setInstituicao('');
    setAplicado({ busca: '', instituicao: '' });
  };
  const mensagem = acoes.erro ?? instituicoes.erro;

  return (
    <>
      <CabecalhoDePagina
        titulo="Ações"
        descricao="Cursos e atividades de instituições, com período, horários e vagas próprias."
        abas={ABAS_EDITAIS}
        atual="/editais/acoes"
        ariaAbas="Editais e ações"
      />
      <AvisoDeSucesso />
      {mensagem ? <Alerta>{mensagem}</Alerta> : null}
      <Filtros rotulo="Filtrar ações" aoEnviar={enviar} aoLimpar={limpar} rotuloDoBotao="Filtrar">
        <Campo
          id="filtro-acao"
          rotulo="Nome da ação"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
        <Selecao
          id="filtro-instituicao"
          rotulo="Instituição"
          vazio="Todas"
          value={instituicao}
          onChange={(e) => setInstituicao(e.target.value)}
          opcoes={(instituicoes.dados ?? []).map((o) => ({ valor: o.id, rotulo: o.razaoSocial }))}
        />
      </Filtros>
      <BlocoDaListagem
        id="lista-acoes"
        titulo="Ações cadastradas"
        cadastro={{
          rotulo: 'Nova ação',
          href: '/editais/acoes/nova',
          permitido: podeUsar(eu, 'gerir_editais_acoes'),
        }}
      >
        {acoes.dados && itens.length === 0 ? (
          <EstadoVazio
            titulo={
              acoes.dados.itens.length === 0 ? 'Nenhuma ação cadastrada' : 'Nenhuma ação encontrada'
            }
          />
        ) : null}
        {itens.length > 0 ? (
          <div className="mn-table-wrap">
            <table className="mn-table">
              <caption className="mn-visually-hidden">Ações cadastradas</caption>
              <thead>
                <tr>
                  <th scope="col">Ação</th>
                  <th scope="col">Instituição</th>
                  <th scope="col">Período</th>
                  <th scope="col">Vagas</th>
                  <th scope="col">Ações</th>
                </tr>
              </thead>
              <tbody>
                {itens.map((a) => (
                  <tr key={a.id}>
                    <td>{a.nome}</td>
                    <td>{nomeInstituicao(a.organizacaoId)}</td>
                    <td>
                      {brData(a.periodoInicio)} a {brData(a.periodoFim)}
                    </td>
                    <td>{a.vagas}</td>
                    <td>
                      <Link
                        className="mn-btn mn-btn-sm mn-btn-outline"
                        href={`/editais/acoes/${a.id}/editar`}
                        aria-label={`Editar a ação ${a.nome}`}
                      >
                        Editar
                      </Link>
                    </td>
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
