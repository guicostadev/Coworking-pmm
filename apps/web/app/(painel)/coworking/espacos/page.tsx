'use client';

import { espacoSchema } from '@coworking/contratos';
import { useState, type FormEvent } from 'react';
import { mensagemDeErro } from '../../../../src/api-cliente';
import {
  alterarEspaco,
  criarEspaco,
  listarEspacos,
  type Espaco,
} from '../../../../src/api-cliente/coworking';
import { Alerta } from '../../../../src/ui/Alerta';
import { ABAS_COWORKING, CabecalhoDePagina } from '../../../../src/ui/CabecalhoDePagina';
import { Campo } from '../../../../src/ui/Campo';
import { useCarregar } from '../../../../src/ui/useCarregar';
import { EstadoVazio } from '../../../../src/ui/EstadoVazio';

export default function Espacos() {
  const { dados, erro: erroCarga, recarregar } = useCarregar(listarEspacos);
  const [nome, setNome] = useState('');
  const [capacidade, setCapacidade] = useState('1');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function adicionar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    const parsed = espacoSchema.safeParse({ nome, capacidade: Number(capacidade), ativo: true });
    if (!parsed.success) {
      setErro(parsed.error.issues[0]?.message ?? 'Confira os dados.');
      return;
    }
    setEnviando(true);
    try {
      await criarEspaco(parsed.data);
      setNome('');
      setCapacidade('1');
      await recarregar();
    } catch (e2) {
      setErro(mensagemDeErro(e2));
    } finally {
      setEnviando(false);
    }
  }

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
      {mensagem ? <Alerta>{mensagem}</Alerta> : null}
      <form className="mn-card mn-form" onSubmit={adicionar} aria-label="Novo espaço">
        <Campo
          id="espaco-nome"
          rotulo="Nome"
          required
          maxLength={80}
          value={nome}
          onChange={(e) => setNome(e.target.value)}
        />
        <Campo
          id="espaco-capacidade"
          rotulo="Capacidade (pessoas)"
          type="number"
          min={1}
          required
          value={capacidade}
          onChange={(e) => setCapacidade(e.target.value)}
        />
        <div className="mn-form-actions">
          <button
            type="submit"
            className="mn-btn mn-btn-primary"
            disabled={enviando}
            aria-busy={enviando}
          >
            Adicionar espaço
          </button>
        </div>
      </form>

      <div className="app-bloco">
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
      </div>
    </>
  );
}
