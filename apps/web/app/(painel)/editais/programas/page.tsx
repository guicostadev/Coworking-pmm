'use client';

import { programaSchema } from '@coworking/contratos';
import { useState, type FormEvent } from 'react';
import { mensagemDeErro } from '../../../../src/api-cliente';
import {
  alterarPrograma,
  criarPrograma,
  listarProgramas,
  type Programa,
} from '../../../../src/api-cliente/editais';
import { Alerta } from '../../../../src/ui/Alerta';
import { ABAS_EDITAIS, CabecalhoDePagina } from '../../../../src/ui/CabecalhoDePagina';
import { Campo } from '../../../../src/ui/Campo';
import { useCarregar } from '../../../../src/ui/useCarregar';
import { EstadoVazio } from '../../../../src/ui/EstadoVazio';

export default function Programas() {
  const { dados, erro: erroCarga, recarregar } = useCarregar(listarProgramas);
  const [nome, setNome] = useState('');
  const [descricao, setDescricao] = useState('');
  const [erro, setErro] = useState<string | null>(null);

  async function adicionar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    const parsed = programaSchema.safeParse({ nome, descricao: descricao || null, ativo: true });
    if (!parsed.success) {
      setErro(parsed.error.issues[0]?.message ?? 'Confira os dados.');
      return;
    }
    try {
      await criarPrograma(parsed.data);
      setNome('');
      setDescricao('');
      await recarregar();
    } catch (e2) {
      setErro(mensagemDeErro(e2));
    }
  }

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
      {mensagem ? <Alerta>{mensagem}</Alerta> : null}
      <form className="mn-card mn-form" onSubmit={adicionar} aria-label="Novo programa">
        <Campo
          id="programa-nome"
          rotulo="Nome"
          required
          maxLength={120}
          value={nome}
          onChange={(e) => setNome(e.target.value)}
        />
        <Campo
          id="programa-descricao"
          rotulo="Descrição"
          maxLength={2000}
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
        />
        <div className="mn-form-actions">
          <button type="submit" className="mn-btn mn-btn-primary">
            Adicionar programa
          </button>
        </div>
      </form>
      <div className="app-bloco">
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
      </div>
    </>
  );
}
