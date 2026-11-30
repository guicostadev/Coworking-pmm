'use client';

import Link from 'next/link';
import { useState } from 'react';
import { mensagemDeErro } from '../../../../src/api-cliente';
import {
  alterarPrograma,
  listarProgramas,
  type Programa,
} from '../../../../src/api-cliente/editais';
import { podeUsar, useEu } from '../../../../src/painel/EuContexto';
import { Alerta } from '../../../../src/ui/Alerta';
import { AvisoDeSucesso } from '../../../../src/ui/AvisoDeSucesso';
import { BlocoDaListagem } from '../../../../src/ui/BlocoDaListagem';
import { ABAS_EDITAIS, CabecalhoDePagina } from '../../../../src/ui/CabecalhoDePagina';
import { EstadoVazio } from '../../../../src/ui/EstadoVazio';
import { useCarregar } from '../../../../src/ui/useCarregar';

export default function Programas() {
  const eu = useEu();
  const { dados, erro: erroCarga, recarregar } = useCarregar(listarProgramas);
  const [erro, setErro] = useState<string | null>(null);

  async function alternar(p: Programa) {
    setErro(null);
    try {
      await alterarPrograma(p.id, { nome: p.nome, descricao: p.descricao, ativo: !p.ativo });
      await recarregar();
    } catch (e2) {
      setErro(mensagemDeErro(e2));
    }
  }

  const mensagem = erro ?? erroCarga;
  return (
    <>
      <CabecalhoDePagina
        titulo="Programas"
        descricao="Programas que reúnem editais e ações."
        abas={ABAS_EDITAIS}
        atual="/editais/programas"
        ariaAbas="Editais e ações"
      />
      <AvisoDeSucesso />
      {mensagem ? <Alerta>{mensagem}</Alerta> : null}
      <BlocoDaListagem
        id="lista-programas"
        titulo="Programas cadastrados"
        cadastro={{
          rotulo: 'Novo programa',
          href: '/editais/programas/novo',
          permitido: podeUsar(eu, 'gerir_editais_acoes'),
        }}
      >
        {dados && dados.itens.length === 0 ? (
          <EstadoVazio titulo="Nenhum programa cadastrado" />
        ) : null}
        {dados && dados.itens.length > 0 ? (
          <div className="mn-table-wrap">
            <table className="mn-table">
              <caption className="mn-visually-hidden">Programas</caption>
              <thead>
                <tr>
                  <th scope="col">Nome</th>
                  <th scope="col">Situação</th>
                  <th scope="col">Ações</th>
                </tr>
              </thead>
              <tbody>
                {dados.itens.map((p) => (
                  <tr key={p.id}>
                    <td>{p.nome}</td>
                    <td>
                      <span
                        className={`mn-badge ${p.ativo ? 'mn-badge-success' : 'mn-badge-warning'}`}
                      >
                        {p.ativo ? 'Ativo' : 'Inativo'}
                      </span>
                    </td>
                    <td>
                      <Link
                        className="mn-btn mn-btn-sm mn-btn-outline"
                        href={`/editais/programas/${p.id}/editar`}
                        aria-label={`Editar ${p.nome}`}
                      >
                        Editar
                      </Link>{' '}
                      <button
                        type="button"
                        className="mn-btn mn-btn-sm mn-btn-outline"
                        onClick={() => alternar(p)}
                        aria-label={`${p.ativo ? 'Desativar' : 'Reativar'} ${p.nome}`}
                      >
                        {p.ativo ? 'Desativar' : 'Reativar'}
                      </button>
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
