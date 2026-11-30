'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { listarEditais, listarProgramas } from '../../../../src/api-cliente/editais';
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

export default function ListaDeEditais() {
  const eu = useEu();
  const editais = useCarregar(listarEditais);
  const programas = useCarregar(listarProgramas);
  const [busca, setBusca] = useState('');
  const [programa, setPrograma] = useState('');
  // Os filtros valem ao enviar o formulário, não a cada tecla.
  const [aplicado, setAplicado] = useState({ busca: '', programa: '' });

  const nomePrograma = (id: string) => programas.dados?.itens.find((p) => p.id === id)?.nome ?? '—';
  const mensagem = editais.erro ?? programas.erro;
  const itens = (editais.dados?.itens ?? []).filter(
    (e) =>
      (!aplicado.programa || e.programaId === aplicado.programa) &&
      (!aplicado.busca || `${e.numero}/${e.ano}`.includes(aplicado.busca.trim())),
  );
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    setAplicado({ busca, programa });
  };
  const limpar = () => {
    setBusca('');
    setPrograma('');
    setAplicado({ busca: '', programa: '' });
  };

  return (
    <>
      <CabecalhoDePagina
        titulo="Editais"
        descricao="Cada edital tem vagas, vigência e regras próprias; as modalidades dividem as vagas."
        abas={ABAS_EDITAIS}
        atual="/editais/lista"
        ariaAbas="Editais e ações"
      />
      <AvisoDeSucesso />
      {mensagem ? <Alerta>{mensagem}</Alerta> : null}
      <Filtros rotulo="Filtrar editais" aoEnviar={enviar} aoLimpar={limpar} rotuloDoBotao="Filtrar">
        <Campo
          id="filtro-edital"
          rotulo="Número ou ano"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
        <Selecao
          id="filtro-programa"
          rotulo="Programa"
          vazio="Todos"
          value={programa}
          onChange={(e) => setPrograma(e.target.value)}
          opcoes={(programas.dados?.itens ?? []).map((p) => ({ valor: p.id, rotulo: p.nome }))}
        />
      </Filtros>
      <BlocoDaListagem
        id="lista-editais"
        titulo="Editais cadastrados"
        cadastro={{
          rotulo: 'Novo edital',
          href: '/editais/lista/novo',
          permitido: podeUsar(eu, 'gerir_editais_acoes'),
        }}
      >
        {editais.dados && itens.length === 0 ? (
          <EstadoVazio
            titulo={
              editais.dados.itens.length === 0
                ? 'Nenhum edital cadastrado'
                : 'Nenhum edital encontrado'
            }
          />
        ) : null}
        {itens.length > 0 ? (
          <div className="mn-table-wrap">
            <table className="mn-table">
              <caption className="mn-visually-hidden">Editais cadastrados</caption>
              <thead>
                <tr>
                  <th scope="col">Edital</th>
                  <th scope="col">Programa</th>
                  <th scope="col">Vigência</th>
                  <th scope="col">Vagas</th>
                </tr>
              </thead>
              <tbody>
                {itens.map((e) => (
                  <tr key={e.id}>
                    <td>
                      <Link href={`/editais/lista/${e.id}`}>
                        {e.numero}/{e.ano}
                      </Link>
                    </td>
                    <td>{nomePrograma(e.programaId)}</td>
                    <td>
                      {brData(e.vigenciaInicio)} a {brData(e.vigenciaFim)}
                    </td>
                    <td>{e.vagasTotal}</td>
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
