'use client';

import Link from 'next/link';
import { useState } from 'react';
import { mensagemDeErro } from '../../../../src/api-cliente';
import { alterarEspaco, listarEspacos, type Espaco } from '../../../../src/api-cliente/coworking';
import { podeUsar, useEu } from '../../../../src/painel/EuContexto';
import { Alerta } from '../../../../src/ui/Alerta';
import { AvisoDeSucesso } from '../../../../src/ui/AvisoDeSucesso';
import { BlocoDaListagem } from '../../../../src/ui/BlocoDaListagem';
import { ABAS_COWORKING, CabecalhoDePagina } from '../../../../src/ui/CabecalhoDePagina';
import { EstadoVazio } from '../../../../src/ui/EstadoVazio';
import { useCarregar } from '../../../../src/ui/useCarregar';

export default function Espacos() {
  const eu = useEu();
  const { dados, erro: erroCarga, recarregar } = useCarregar(listarEspacos);
  const [erro, setErro] = useState<string | null>(null);

  async function alternar(esp: Espaco) {
    setErro(null);
    try {
      await alterarEspaco(esp.id, {
        nome: esp.nome,
        capacidade: esp.capacidade,
        ativo: !esp.ativo,
      });
      await recarregar();
    } catch (e2) {
      setErro(mensagemDeErro(e2));
    }
  }

  const mensagem = erro ?? erroCarga;
  return (
    <>
      <CabecalhoDePagina
        titulo="Espaços de trabalho"
        descricao="Mesas e salas disponíveis no Espaço Coworking."
        abas={ABAS_COWORKING}
        atual="/coworking/espacos"
        ariaAbas="Coworking"
      />
      <AvisoDeSucesso />
      {mensagem ? <Alerta>{mensagem}</Alerta> : null}
      <BlocoDaListagem
        id="lista-espacos"
        titulo="Espaços cadastrados"
        cadastro={{
          rotulo: 'Novo espaço',
          href: '/coworking/espacos/novo',
          permitido: podeUsar(eu, 'configurar_coworking'),
        }}
      >
        {dados && dados.itens.length === 0 ? (
          <EstadoVazio titulo="Nenhum espaço cadastrado" />
        ) : null}
        {dados && dados.itens.length > 0 ? (
          <div className="mn-table-wrap">
            <table className="mn-table">
              <caption className="mn-visually-hidden">Espaços de trabalho</caption>
              <thead>
                <tr>
                  <th scope="col">Nome</th>
                  <th scope="col">Capacidade</th>
                  <th scope="col">Situação</th>
                  <th scope="col">Ações</th>
                </tr>
              </thead>
              <tbody>
                {dados.itens.map((esp) => (
                  <tr key={esp.id}>
                    <td>{esp.nome}</td>
                    <td>{esp.capacidade}</td>
                    <td>
                      <span
                        className={`mn-badge ${esp.ativo ? 'mn-badge-success' : 'mn-badge-warning'}`}
                      >
                        {esp.ativo ? 'Ativo' : 'Inativo'}
                      </span>
                    </td>
                    <td>
                      <Link
                        className="mn-btn mn-btn-sm mn-btn-outline"
                        href={`/coworking/espacos/${esp.id}/editar`}
                        aria-label={`Editar ${esp.nome}`}
                      >
                        Editar
                      </Link>{' '}
                      <button
                        type="button"
                        className="mn-btn mn-btn-sm mn-btn-outline"
                        onClick={() => alternar(esp)}
                        aria-label={`${esp.ativo ? 'Desativar' : 'Reativar'} ${esp.nome}`}
                      >
                        {esp.ativo ? 'Desativar' : 'Reativar'}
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
