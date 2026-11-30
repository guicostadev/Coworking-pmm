'use client';

import { useState } from 'react';
import { mensagemDeErro } from '../../../../src/api-cliente';
import {
  regrasDeRetencao,
  ROTULO_RETENCAO,
  salvarRegra,
  type RegraDeRetencao,
} from '../../../../src/api-cliente/lgpd';
import { brData } from '../../../../src/pessoas/SituacaoDeAcesso';
import { Alerta } from '../../../../src/ui/Alerta';
import { CabecalhoDePagina } from '../../../../src/ui/CabecalhoDePagina';
import { Campo } from '../../../../src/ui/Campo';
import { useCarregar } from '../../../../src/ui/useCarregar';

export default function Retencao() {
  const { dados, erro: erroCarga, recarregar } = useCarregar(regrasDeRetencao);
  const [editando, setEditando] = useState<RegraDeRetencao | null>(null);
  const [prazo, setPrazo] = useState('');
  const [referencia, setReferencia] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (!editando) return;
    setErro(null);
    setAviso(null);
    try {
      await salvarRegra(editando.tipo, { prazoDias: Number(prazo), referencia });
      setAviso('Regra de retenção atualizada.');
      setEditando(null);
      await recarregar();
    } catch (e2) {
      setErro(mensagemDeErro(e2));
    }
  }

  const mensagem = erro ?? erroCarga;
  return (
    <>
      <CabecalhoDePagina
        titulo="Retenção de dados"
        descricao="Prazos para eliminar dados que a lei não manda guardar. A rotina roda todo dia às 02:00."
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
            <caption className="mn-visually-hidden">Regras de retenção</caption>
            <thead>
              <tr>
                <th scope="col">Dado</th>
                <th scope="col">Prazo</th>
                <th scope="col">Referência</th>
                <th scope="col">Atualizada em</th>
                <th scope="col">Ações</th>
              </tr>
            </thead>
            <tbody>
              {dados.map((r) => (
                <tr key={r.tipo}>
                  <td>{ROTULO_RETENCAO[r.tipo] ?? r.tipo}</td>
                  <td>{r.prazoDias} dias</td>
                  <td>{r.referencia}</td>
                  <td>{brData(r.atualizadoEm)}</td>
                  <td>
                    <button
                      type="button"
                      className="mn-btn mn-btn-sm mn-btn-outline"
                      aria-label={`Editar regra: ${ROTULO_RETENCAO[r.tipo] ?? r.tipo}`}
                      onClick={() => {
                        setEditando(r);
                        setPrazo(String(r.prazoDias));
                        setReferencia(r.referencia);
                      }}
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
      {editando ? (
        <form className="mn-card mn-form" onSubmit={salvar} aria-label="Editar regra de retenção">
          <h2 className="mn-h2">{ROTULO_RETENCAO[editando.tipo] ?? editando.tipo}</h2>
          <Campo
            id="ret-prazo"
            rotulo="Prazo em dias"
            type="number"
            min={1}
            required
            value={prazo}
            onChange={(e) => setPrazo(e.target.value)}
          />
          <Campo
            id="ret-ref"
            rotulo="Referência (norma ou critério)"
            required
            maxLength={255}
            value={referencia}
            onChange={(e) => setReferencia(e.target.value)}
          />
          <div className="mn-form-actions">
            <button
              type="button"
              className="mn-btn mn-btn-outline"
              onClick={() => setEditando(null)}
            >
              Cancelar
            </button>
            <button type="submit" className="mn-btn mn-btn-primary">
              Salvar regra
            </button>
          </div>
        </form>
      ) : null}
    </>
  );
}
