'use client';

import type { Permissao } from '@coworking/contratos';
import { useState, type FormEvent } from 'react';
import { mensagemDeErro } from '../../../../src/api-cliente';
import {
  atualizarPerfil,
  criarPerfil,
  listarPerfis,
  type Perfil,
} from '../../../../src/api-cliente/equipe';
import { ROTULO_PERMISSAO, TODAS_AS_PERMISSOES } from '../../../../src/equipe/permissoes';
import { Alerta } from '../../../../src/ui/Alerta';
import { CabecalhoDePagina } from '../../../../src/ui/CabecalhoDePagina';
import { Campo } from '../../../../src/ui/Campo';
import { useCarregar } from '../../../../src/ui/useCarregar';

export default function Perfis() {
  const { dados, erro: erroCarga, recarregar } = useCarregar(listarPerfis);
  const [editando, setEditando] = useState<Perfil | null>(null);
  const [nome, setNome] = useState('');
  const [permissoes, setPermissoes] = useState<string[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  function novo() {
    setEditando(null);
    setNome('');
    setPermissoes([]);
  }
  function editar(p: Perfil) {
    setEditando(p);
    setNome(p.nome);
    setPermissoes(p.permissoes);
  }

  async function salvar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    setAviso(null);
    const corpo = { nome, permissoes: permissoes as Permissao[] };
    try {
      if (editando) await atualizarPerfil(editando.id, corpo);
      else await criarPerfil(corpo);
      setAviso(editando ? 'Perfil atualizado.' : 'Perfil criado.');
      novo();
      await recarregar();
    } catch (e2) {
      setErro(mensagemDeErro(e2));
    }
  }

  const mensagem = erro ?? erroCarga;
  return (
    <>
      <CabecalhoDePagina
        titulo="Perfis e permissões"
        descricao="Cada perfil reúne as permissões que a pessoa pode usar."
      />
      {mensagem ? <Alerta>{mensagem}</Alerta> : null}
      {aviso ? (
        <div role="status" className="mn-alert mn-alert-success">
          <div className="mn-alert-body">{aviso}</div>
        </div>
      ) : null}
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
                    {p.sistema ? <span className="mn-form-hint"> (perfil do sistema)</span> : null}
                  </td>
                  <td>{p.permissoes.length}</td>
                  <td>
                    <button
                      type="button"
                      className="mn-btn mn-btn-sm mn-btn-outline"
                      aria-label={`Editar ${p.nome}`}
                      onClick={() => editar(p)}
                    >
                      Editar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      <section className="app-bloco" aria-labelledby="titulo-perfil">
        <h2 id="titulo-perfil" className="mn-h2">
          {editando ? `Editar perfil ${editando.nome}` : 'Novo perfil'}
        </h2>
        <form className="mn-card mn-form" onSubmit={salvar} aria-label="Dados do perfil">
          <Campo
            id="perfil-nome"
            rotulo="Nome do perfil"
            required
            maxLength={60}
            disabled={editando?.sistema}
            ajuda={editando?.sistema ? 'Perfis do sistema não podem ser renomeados.' : undefined}
            value={nome}
            onChange={(e) => setNome(e.target.value)}
          />
          <fieldset className="mn-fieldset">
            <legend className="mn-label">Permissões</legend>
            {TODAS_AS_PERMISSOES.map((perm) => (
              <label key={perm} className="mn-checkbox">
                <input
                  type="checkbox"
                  checked={permissoes.includes(perm)}
                  onChange={(e) =>
                    setPermissoes((m) =>
                      e.target.checked ? [...m, perm] : m.filter((x) => x !== perm),
                    )
                  }
                />
                <span>{ROTULO_PERMISSAO[perm]}</span>
              </label>
            ))}
          </fieldset>
          <div className="mn-form-actions">
            {editando ? (
              <button type="button" className="mn-btn mn-btn-outline" onClick={novo}>
                Cancelar edição
              </button>
            ) : null}
            <button type="submit" className="mn-btn mn-btn-primary">
              {editando ? 'Salvar perfil' : 'Criar perfil'}
            </button>
          </div>
        </form>
      </section>
    </>
  );
}
