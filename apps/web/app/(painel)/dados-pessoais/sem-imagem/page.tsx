'use client';

import Link from 'next/link';
import { useState } from 'react';
import { naoAutorizamImagem } from '../../../../src/api-cliente/lgpd';
import { Alerta } from '../../../../src/ui/Alerta';
import { BlocoDaListagem } from '../../../../src/ui/BlocoDaListagem';
import { CabecalhoDePagina } from '../../../../src/ui/CabecalhoDePagina';
import { useCarregar } from '../../../../src/ui/useCarregar';

const TAMANHO = 20;

export default function SemImagem() {
  const [pagina, setPagina] = useState(1);
  const { dados, erro } = useCarregar(() => naoAutorizamImagem(pagina), [pagina]);
  const paginas = dados ? Math.max(1, Math.ceil(dados.total / TAMANHO)) : 1;
  return (
    <>
      <CabecalhoDePagina
        titulo="Quem não autoriza o uso de imagem"
        descricao="Pessoas que nunca autorizaram ou revogaram. Consulte antes de fotografar ou publicar."
      />
      {erro ? <Alerta>{erro}</Alerta> : null}
      <BlocoDaListagem id="lista-sem-imagem" titulo="Pessoas sem autorização de imagem">
        {dados && dados.itens.length === 0 ? (
          <p>Todas as pessoas cadastradas autorizam o uso de imagem.</p>
        ) : null}
        {dados && dados.itens.length > 0 ? (
          <>
            <div className="mn-table-wrap">
              <table className="mn-table">
                <caption className="mn-visually-hidden">
                  Pessoas que não autorizam o uso de imagem
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Nome</th>
                    <th scope="col">Perfil</th>
                  </tr>
                </thead>
                <tbody>
                  {dados.itens.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <Link href={`/pessoas/${p.id}`}>{p.nome}</Link>
                      </td>
                      <td>{p.perfil}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <nav aria-label="Páginas">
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
