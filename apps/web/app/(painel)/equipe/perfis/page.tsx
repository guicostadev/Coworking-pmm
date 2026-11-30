'use client';

import Link from 'next/link';
import { listarPerfis } from '../../../../src/api-cliente/equipe';
import { podeUsar, useEu } from '../../../../src/painel/EuContexto';
import { Alerta } from '../../../../src/ui/Alerta';
import { AvisoDeSucesso } from '../../../../src/ui/AvisoDeSucesso';
import { BlocoDaListagem } from '../../../../src/ui/BlocoDaListagem';
import { CabecalhoDePagina } from '../../../../src/ui/CabecalhoDePagina';
import { useCarregar } from '../../../../src/ui/useCarregar';

export default function Perfis() {
  const eu = useEu();
  const { dados, erro } = useCarregar(listarPerfis);
  return (
    <>
      <CabecalhoDePagina
        titulo="Perfis e permissões"
        descricao="Cada perfil reúne as permissões que a pessoa pode usar."
      />
      <AvisoDeSucesso />
      {erro ? <Alerta>{erro}</Alerta> : null}
      <BlocoDaListagem
        id="lista-perfis"
        titulo="Perfis"
        cadastro={{
          rotulo: 'Novo perfil',
          href: '/equipe/perfis/novo',
          permitido: podeUsar(eu, 'gerir_perfis'),
        }}
      >
        {dados ? (
          <div className="mn-table-wrap">
            <table className="mn-table">
              <caption className="mn-visually-hidden">Perfis</caption>
              <thead>
                <tr>
                  <th scope="col">Perfil</th>
                  <th scope="col">Permissões</th>
                  <th scope="col">Ações</th>
                </tr>
              </thead>
              <tbody>
                {dados.map((p) => (
                  <tr key={p.id}>
                    <td>
                      {p.nome}
                      {p.sistema ? (
                        <span className="mn-form-hint"> (perfil do sistema)</span>
                      ) : null}
                    </td>
                    <td>{p.permissoes.length}</td>
                    <td>
                      <Link
                        className="mn-btn mn-btn-sm mn-btn-outline"
                        href={`/equipe/perfis/${p.id}/editar`}
                        aria-label={`Editar ${p.nome}`}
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
