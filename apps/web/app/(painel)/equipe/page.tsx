'use client';

import Link from 'next/link';
import { useState } from 'react';
import { mensagemDeErro } from '../../../src/api-cliente';
import {
  alterarPerfisDoServidor,
  desativarServidor,
  listarPerfis,
  listarServidores,
  reativarServidor,
  redefinirSenhaDoServidor,
  type Servidor,
} from '../../../src/api-cliente/equipe';
import { Alerta } from '../../../src/ui/Alerta';
import { CabecalhoDePagina } from '../../../src/ui/CabecalhoDePagina';
import { useCarregar } from '../../../src/ui/useCarregar';

export default function Equipe() {
  const servidores = useCarregar(listarServidores);
  const perfis = useCarregar(listarPerfis);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [editando, setEditando] = useState<string | null>(null);
  const [marcados, setMarcados] = useState<string[]>([]);

  async function executar(acao: () => Promise<unknown>, texto: string) {
    setErro(null);
    setAviso(null);
    try {
      await acao();
      setAviso(texto);
      setEditando(null);
      await servidores.recarregar();
    } catch (e) {
      setErro(mensagemDeErro(e));
    }
  }

  function editar(s: Servidor) {
    setEditando(s.id);
    setMarcados(s.perfis.map((p) => p.id));
  }

  const mensagem = erro ?? servidores.erro;
  return (
    <>
      <CabecalhoDePagina
        titulo="Equipe"
        descricao="Contas de servidores e os perfis de cada um."
        acao={
          <Link className="mn-btn mn-btn-primary" href="/equipe/novo">
            Novo servidor
          </Link>
        }
      />
      {mensagem ? <Alerta>{mensagem}</Alerta> : null}
      {aviso ? (
        <div role="status" className="mn-alert mn-alert-success">
          <div className="mn-alert-body">{aviso}</div>
        </div>
      ) : null}
      {servidores.dados ? (
        <div className="mn-table-wrap">
          <table className="mn-table">
            <caption className="mn-visually-hidden">Servidores</caption>
            <thead>
              <tr>
                <th scope="col">Nome</th>
                <th scope="col">Usuário</th>
                <th scope="col">Perfis</th>
                <th scope="col">Situação</th>
                <th scope="col">Ações</th>
              </tr>
            </thead>
            <tbody>
              {servidores.dados.map((s) => (
                <tr key={s.id}>
                  <td>
                    {s.nome}
                    <br />
                    <span className="mn-form-hint">{s.email}</span>
                  </td>
                  <td>{s.usuario}</td>
                  <td>
                    {editando === s.id ? (
                      <form
                        className="mn-form"
                        aria-label={`Perfis de ${s.nome}`}
                        onSubmit={(e) => {
                          e.preventDefault();
                          void executar(
                            () => alterarPerfisDoServidor(s.id, marcados),
                            'Perfis atualizados.',
                          );
                        }}
                      >
                        {(perfis.dados ?? []).map((p) => (
                          <label key={p.id} className="mn-checkbox">
                            <input
                              type="checkbox"
                              checked={marcados.includes(p.id)}
                              onChange={(e) =>
                                setMarcados((m) =>
                                  e.target.checked ? [...m, p.id] : m.filter((x) => x !== p.id),
                                )
                              }
                            />
                            <span>{p.nome}</span>
                          </label>
                        ))}
                        {perfis.erro ? <Alerta>{perfis.erro}</Alerta> : null}
                        <div className="mn-form-actions">
                          <button
                            type="button"
                            className="mn-btn mn-btn-sm mn-btn-outline"
                            onClick={() => setEditando(null)}
                          >
                            Cancelar
                          </button>
                          <button type="submit" className="mn-btn mn-btn-sm mn-btn-primary">
                            Salvar perfis
                          </button>
                        </div>
                      </form>
                    ) : (
                      s.perfis.map((p) => p.nome).join(', ')
                    )}
                  </td>
                  <td>
                    <span
                      className={`mn-badge ${s.ativo ? 'mn-badge-success' : 'mn-badge-danger'}`}
                    >
                      {s.ativo ? 'Ativo' : 'Desativado'}
                    </span>
                    {s.deveTrocarSenha ? (
                      <span className="mn-form-hint"> Senha provisória</span>
                    ) : null}
                  </td>
                  <td>
                    <button
                      type="button"
                      className="mn-btn mn-btn-sm mn-btn-outline"
                      aria-label={`Alterar perfis de ${s.nome}`}
                      onClick={() => editar(s)}
                    >
                      Perfis
                    </button>{' '}
                    {s.ativo ? (
                      <button
                        type="button"
                        className="mn-btn mn-btn-sm mn-btn-outline-danger"
                        aria-label={`Desativar ${s.nome}`}
                        onClick={() =>
                          executar(
                            () => desativarServidor(s.id),
                            'Conta desativada; as sessões foram encerradas.',
                          )
                        }
                      >
                        Desativar
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="mn-btn mn-btn-sm mn-btn-outline"
                        aria-label={`Reativar ${s.nome}`}
                        onClick={() => executar(() => reativarServidor(s.id), 'Conta reativada.')}
                      >
                        Reativar
                      </button>
                    )}{' '}
                    <button
                      type="button"
                      className="mn-btn mn-btn-sm mn-btn-outline"
                      aria-label={`Redefinir senha de ${s.nome}`}
                      onClick={() =>
                        executar(
                          () => redefinirSenhaDoServidor(s.id),
                          'Nova senha provisória enviada por e-mail.',
                        )
                      }
                    >
                      Redefinir senha
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </>
  );
}
