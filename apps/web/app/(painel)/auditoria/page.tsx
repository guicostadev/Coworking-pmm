'use client';

import { useState } from 'react';
import { consultarAuditoria } from '../../../src/api-cliente/equipe';
import { Alerta } from '../../../src/ui/Alerta';
import { BlocoDaListagem } from '../../../src/ui/BlocoDaListagem';
import { CabecalhoDePagina } from '../../../src/ui/CabecalhoDePagina';
import { EstadoVazio } from '../../../src/ui/EstadoVazio';
import { Filtros } from '../../../src/ui/Filtros';
import { Campo } from '../../../src/ui/Campo';
import { useCarregar } from '../../../src/ui/useCarregar';

const TAMANHO = 20;
const quando = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });

export default function Auditoria() {
  const [acao, setAcao] = useState('');
  const [entidade, setEntidade] = useState('');
  const [de, setDe] = useState('');
  const [ate, setAte] = useState('');
  const [pagina, setPagina] = useState(1);
  const { dados, erro } = useCarregar(
    () => consultarAuditoria({ acao, entidade, de, ate, pagina }),
    [acao, entidade, de, ate, pagina],
  );
  const paginas = dados ? Math.max(1, Math.ceil(dados.total / TAMANHO)) : 1;
  const filtrar = (f: (v: string) => void) => (e: { target: { value: string } }) => {
    f(e.target.value);
    setPagina(1);
  };

  return (
    <>
      <CabecalhoDePagina
        titulo="Log de auditoria"
        descricao="Quem fez o quê e quando, do mais recente ao mais antigo."
      />
      {erro ? <Alerta>{erro}</Alerta> : null}
      <Filtros
        rotulo="Filtros do log"
        aoEnviar={(e) => e.preventDefault()}
        aoLimpar={() => {
          setAcao('');
          setEntidade('');
          setDe('');
          setAte('');
          setPagina(1);
        }}
        rotuloDoBotao="Filtrar"
      >
        <Campo
          id="aud-acao"
          rotulo="Ação (ex.: perfil.criar)"
          value={acao}
          onChange={filtrar(setAcao)}
        />
        <Campo
          id="aud-entidade"
          rotulo="Entidade (ex.: servidor)"
          value={entidade}
          onChange={filtrar(setEntidade)}
        />
        <Campo id="aud-de" rotulo="De" type="date" value={de} onChange={filtrar(setDe)} />
        <Campo id="aud-ate" rotulo="Até" type="date" value={ate} onChange={filtrar(setAte)} />
      </Filtros>
      <BlocoDaListagem id="lista-auditoria" titulo="Registros de auditoria">
        {dados && dados.itens.length === 0 ? (
          <EstadoVazio titulo="Nenhum registro para esses filtros" />
        ) : null}
        {dados && dados.itens.length > 0 ? (
          <>
            <div className="mn-table-wrap">
              <table className="mn-table">
                <caption className="mn-visually-hidden">Registros de auditoria</caption>
                <thead>
                  <tr>
                    <th scope="col">Quando</th>
                    <th scope="col">Quem</th>
                    <th scope="col">Ação</th>
                    <th scope="col">Entidade</th>
                    <th scope="col">Detalhes</th>
                  </tr>
                </thead>
                <tbody>
                  {dados.itens.map((r) => (
                    <tr key={r.id}>
                      <td>{quando(r.ocorridoEm)}</td>
                      <td>{r.servidor?.nome ?? r.ator}</td>
                      <td>{r.acao}</td>
                      <td>{r.entidade}</td>
                      <td>
                        <details>
                          <summary>Ver antes e depois</summary>
                          <pre>{JSON.stringify({ antes: r.antes, depois: r.depois }, null, 2)}</pre>
                        </details>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <nav aria-label="Páginas do log">
              <button
                type="button"
                className="mn-btn mn-btn-sm mn-btn-outline"
                disabled={pagina <= 1}
                onClick={() => setPagina(pagina - 1)}
              >
                Anterior
              </button>{' '}
              <span>
                Página {pagina} de {paginas}
              </span>{' '}
              <button
                type="button"
                className="mn-btn mn-btn-sm mn-btn-outline"
                disabled={pagina >= paginas}
                onClick={() => setPagina(pagina + 1)}
              >
                Próxima
              </button>
            </nav>
          </>
        ) : null}
      </BlocoDaListagem>
    </>
  );
}
