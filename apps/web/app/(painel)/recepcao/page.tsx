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
      <form className="mn-form" onSubmit={consultar} role="search" aria-label="Consultar acesso">
        <Campo
          id="recepcao-busca"
          rotulo="Nome ou CPF"
          required
          autoComplete="off"
          value={termo}
          onChange={(e) => setTermo(e.target.value)}
        />
        <div className="mn-form-actions">
          <button type="submit" className="mn-btn mn-btn-primary">
            Consultar
          </button>
        </div>
      </form>

      <div className="mn-bloco" aria-live="polite">
        {achadas && achadas.length === 0 ? <p>Nenhuma pessoa encontrada.</p> : null}
        {achadas && achadas.length > 0 ? (
          <ul>
            {achadas.map((p) => (
              <li key={p.id}>
                {p.nome} ({p.cpfMascarado}){' '}
                <button
                  type="button"
                  className="mn-btn mn-btn-sm mn-btn-outline"
                  aria-label={`Consultar ${p.nome}`}
                  onClick={() => abrir(p)}
                >
                  Consultar
                </button>
              </li>
            ))}
          </ul>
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
