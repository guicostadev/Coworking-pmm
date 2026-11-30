'use client';

import { useState, type FormEvent } from 'react';
import { mensagemDeErro } from '../../../src/api-cliente';
import { DIAS_DA_SEMANA } from '../../../src/api-cliente/coworking';
import {
  situacaoDaPessoa,
  situacaoPorCpf,
  type SituacaoDaRecepcao,
} from '../../../src/api-cliente/autorizacoes';
import { listarPessoas, type Pessoa } from '../../../src/api-cliente/pessoas';
import { brData } from '../../../src/pessoas/SituacaoDeAcesso';
import { Alerta } from '../../../src/ui/Alerta';
import { CabecalhoDePagina } from '../../../src/ui/CabecalhoDePagina';
import { Campo } from '../../../src/ui/Campo';
import { EstadoVazio } from '../../../src/ui/EstadoVazio';
import { Filtros } from '../../../src/ui/Filtros';

const PARECE_CPF = /^\d{3}\.?\d{3}\.?\d{3}-?\d{2}$/;

export default function Recepcao() {
  const [termo, setTermo] = useState('');
  const [achadas, setAchadas] = useState<Pessoa[] | null>(null);
  const [situacao, setSituacao] = useState<SituacaoDaRecepcao | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  async function consultar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    setSituacao(null);
    setAchadas(null);
    const t = termo.trim();
    try {
      if (PARECE_CPF.test(t)) {
        // O CPF nunca vai na URL: a consulta usa o corpo da requisição.
        setSituacao(await situacaoPorCpf(t));
      } else {
        const r = (await listarPessoas({ busca: t })).itens;
        if (r.length === 1) setSituacao(await situacaoDaPessoa(r[0]!.id));
        else setAchadas(r);
      }
    } catch (e2) {
      setErro(mensagemDeErro(e2));
    }
  }

  async function abrir(p: Pessoa) {
    setErro(null);
    try {
      setSituacao(await situacaoDaPessoa(p.id));
      setAchadas(null);
    } catch (e) {
      setErro(mensagemDeErro(e));
    }
  }

  return (
    <>
      <CabecalhoDePagina
        titulo="Recepção"
        descricao="Consulte se a pessoa pode entrar agora, por nome ou CPF."
      />
      {erro ? <Alerta>{erro}</Alerta> : null}
      <Filtros
        rotulo="Consultar acesso"
        aoEnviar={consultar}
        rotuloDoBotao="Consultar"
        aoLimpar={() => {
          setTermo('');
          setAchadas(null);
          setSituacao(null);
          setErro(null);
        }}
      >
        <Campo
          id="recepcao-busca"
          grupo="is-wide"
          rotulo="Nome ou CPF"
          required
          autoComplete="off"
          value={termo}
          onChange={(e) => setTermo(e.target.value)}
        />
      </Filtros>

      <div className="mn-stack" aria-live="polite">
        {achadas && achadas.length === 0 ? (
          <EstadoVazio
            titulo="Nenhuma pessoa encontrada"
            texto="Confira o nome ou o CPF e consulte de novo."
          />
        ) : null}
        {achadas && achadas.length > 0 ? (
          <div className="mn-table-wrap mn-table-stack">
            <table className="mn-table">
              <caption className="mn-visually-hidden">Pessoas encontradas</caption>
              <thead>
                <tr>
                  <th scope="col">Nome</th>
                  <th scope="col">CPF</th>
                  <th scope="col" className="mn-col-actions">
                    <span className="mn-visually-hidden">Ações</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {achadas.map((p) => (
                  <tr key={p.id}>
                    <td data-label="Nome">{p.nome}</td>
                    <td data-label="CPF">{p.cpfMascarado}</td>
                    <td data-label="Ações" className="mn-col-actions">
                      <button
                        type="button"
                        className="mn-btn mn-btn-sm mn-btn-outline"
                        aria-label={`Consultar ${p.nome}`}
                        onClick={() => abrir(p)}
                      >
                        Consultar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}

        {situacao ? (
          <article className="mn-card" aria-label={`Situação de ${situacao.pessoa.nome}`}>
            <div className="mn-card-body">
              {situacao.foto ? (
                <img
                  src={situacao.foto}
                  alt={`Foto de ${situacao.pessoa.nome}`}
                  width={160}
                  height={160}
                  style={{ objectFit: 'cover', borderRadius: 'var(--radius-md)' }}
                />
              ) : null}
              <h2 className="mn-h2">{situacao.pessoa.nome}</h2>
              <p>
                <span
                  className={`mn-badge ${situacao.liberado ? 'mn-badge-success' : 'mn-badge-danger'}`}
                >
                  {situacao.rotulo}
                </span>
              </p>
              {!situacao.liberado && situacao.motivo ? <p>{situacao.motivo}</p> : null}
              {situacao.aceiteAtualizar ? (
                <p className="mn-form-hint">
                  Aceite a atualizar: há uma nova versão do Regimento ou do Termo. O acesso continua
                  liberado.
                </p>
              ) : null}
              <dl>
                {situacao.modalidade ? (
                  <>
                    <dt>Modalidade</dt>
                    <dd>{situacao.modalidade.nome}</dd>
                  </>
                ) : null}
                {situacao.acao ? (
                  <>
                    <dt>Ação</dt>
                    <dd>{situacao.acao.nome}</dd>
                  </>
                ) : null}
                {situacao.turnos.length > 0 ? (
                  <>
                    <dt>Turnos</dt>
                    <dd>{situacao.turnos.join(', ')}</dd>
                  </>
                ) : null}
                {situacao.horarios.length > 0 ? (
                  <>
                    <dt>Dias e turnos</dt>
                    <dd>
                      {situacao.horarios
                        .map((h) => `${DIAS_DA_SEMANA[h.diaSemana]} (${h.turno})`)
                        .join(', ')}
                    </dd>
                  </>
                ) : null}
                {situacao.vigencia ? (
                  <>
                    <dt>Vigência</dt>
                    <dd>
                      {brData(situacao.vigencia.inicio)} a {brData(situacao.vigencia.fim)}
                    </dd>
                  </>
                ) : null}
              </dl>
            </div>
          </article>
        ) : null}
      </div>
    </>
  );
}
