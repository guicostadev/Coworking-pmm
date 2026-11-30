'use client';

import type { FeriadoEntrada } from '@coworking/contratos';
import { feriadoSchema } from '@coworking/contratos';
import { useState, type FormEvent } from 'react';
import { mensagemDeErro } from '../../../../src/api-cliente';
import {
  criarFeriado,
  listarFeriados,
  removerFeriado,
  type Feriado,
} from '../../../../src/api-cliente/coworking';
import { Alerta } from '../../../../src/ui/Alerta';
import { Campo } from '../../../../src/ui/Campo';
import { ABAS_COWORKING, CabecalhoDePagina } from '../../../../src/ui/CabecalhoDePagina';
import { useCarregar } from '../../../../src/ui/useCarregar';
import { EstadoVazio } from '../../../../src/ui/EstadoVazio';

const ABRANGENCIAS: Record<FeriadoEntrada['abrangencia'], string> = {
  NACIONAL: 'Nacional',
  ESTADUAL: 'Estadual',
  MUNICIPAL: 'Municipal',
  PONTO_FACULTATIVO: 'Ponto facultativo',
};

export default function Feriados() {
  const { dados, erro: erroCarga, recarregar } = useCarregar(listarFeriados);
  const [data, setData] = useState('');
  const [descricao, setDescricao] = useState('');
  const [abrangencia, setAbrangencia] = useState<FeriadoEntrada['abrangencia']>('MUNICIPAL');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function adicionar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    const parsed = feriadoSchema.safeParse({ data, descricao, abrangencia });
    if (!parsed.success) {
      setErro(parsed.error.issues[0]?.message ?? 'Confira os dados.');
      return;
    }
    setEnviando(true);
    try {
      await criarFeriado(parsed.data);
      setData('');
      setDescricao('');
      await recarregar();
    } catch (e2) {
      setErro(mensagemDeErro(e2));
    } finally {
      setEnviando(false);
    }
  }

  async function remover(f: Feriado) {
    setErro(null);
    try {
      await removerFeriado(f.id);
      await recarregar();
    } catch (e2) {
      setErro(mensagemDeErro(e2));
    }
  }

  const mensagem = erro ?? erroCarga;
  return (
    <>
      <CabecalhoDePagina
        titulo="Feriados"
        descricao="Os feriados entram na contagem de dias úteis dos prazos de recurso."
        abas={ABAS_COWORKING}
        atual="/coworking/feriados"
        ariaAbas="Coworking"
      />
      {mensagem ? <Alerta>{mensagem}</Alerta> : null}
      <form className="mn-card mn-form" onSubmit={adicionar} aria-label="Novo feriado">
        <Campo
          id="feriado-data"
          rotulo="Data"
          type="date"
          required
          value={data}
          onChange={(e) => setData(e.target.value)}
        />
        <Campo
          id="feriado-descricao"
          rotulo="Descrição"
          required
          maxLength={120}
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
        />
        <div className="mn-form-group">
          <label className="mn-label" htmlFor="feriado-abrangencia">
            Abrangência
          </label>
          <select
            id="feriado-abrangencia"
            className="mn-select"
            value={abrangencia}
            onChange={(e) => setAbrangencia(e.target.value as FeriadoEntrada['abrangencia'])}
          >
            {Object.entries(ABRANGENCIAS).map(([valor, rotulo]) => (
              <option key={valor} value={valor}>
                {rotulo}
              </option>
            ))}
          </select>
        </div>
        <div className="mn-form-actions">
          <button
            type="submit"
            className="mn-btn mn-btn-primary"
            disabled={enviando}
            aria-busy={enviando}
          >
            Adicionar feriado
          </button>
        </div>
      </form>

      <div className="app-bloco">
        {dados && dados.itens.length === 0 ? (
          <EstadoVazio titulo="Nenhum feriado cadastrado" />
        ) : null}
        {dados && dados.itens.length > 0 ? (
          <div className="mn-table-wrap">
            <table className="mn-table">
              <caption className="mn-visually-hidden">Feriados cadastrados</caption>
              <thead>
                <tr>
                  <th scope="col">Data</th>
                  <th scope="col">Descrição</th>
                  <th scope="col">Abrangência</th>
                  <th scope="col">Ações</th>
                </tr>
              </thead>
              <tbody>
                {dados.itens.map((f) => (
                  <tr key={f.id}>
                    <td>{f.data.split('-').reverse().join('/')}</td>
                    <td>{f.descricao}</td>
                    <td>{ABRANGENCIAS[f.abrangencia]}</td>
                    <td>
                      <button
                        type="button"
                        className="mn-btn mn-btn-sm mn-btn-outline-danger"
                        onClick={() => remover(f)}
                        aria-label={`Remover o feriado ${f.descricao}`}
                      >
                        Remover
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
