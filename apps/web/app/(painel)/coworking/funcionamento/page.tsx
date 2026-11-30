'use client';

import { excecaoDataSchema, novaConfiguracaoSchema } from '@coworking/contratos';
import { useState, type FormEvent } from 'react';
import { mensagemDeErro } from '../../../../src/api-cliente';
import {
  criarExcecao,
  definirFuncionamento,
  DIAS_DA_SEMANA,
  funcionamentoEm,
  type Turno,
} from '../../../../src/api-cliente/coworking';
import { Alerta } from '../../../../src/ui/Alerta';
import { ABAS_COWORKING, CabecalhoDePagina } from '../../../../src/ui/CabecalhoDePagina';
import { Campo } from '../../../../src/ui/Campo';
import { useCarregar } from '../../../../src/ui/useCarregar';

const brData = (iso: string) => iso.split('-').reverse().join('/');
const TURNO_VAZIO: Turno = {
  diaSemana: 1,
  nome: '',
  inicio: '08:00',
  fim: '12:00',
  exigeReserva: false,
};

export default function Funcionamento() {
  const [consulta, setConsulta] = useState('');
  const {
    dados,
    erro: erroCarga,
    recarregar,
  } = useCarregar(() => funcionamentoEm(consulta || undefined));
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  // Nova configuração de horário
  const [vigenteDesde, setVigenteDesde] = useState('');
  const [turnos, setTurnos] = useState<Turno[]>([{ ...TURNO_VAZIO }]);
  // Exceção por data
  const [exData, setExData] = useState('');
  const [exTipo, setExTipo] = useState<'FECHADO' | 'HORARIO_ESPECIAL'>('FECHADO');
  const [exInicio, setExInicio] = useState('');
  const [exFim, setExFim] = useState('');
  const [exMotivo, setExMotivo] = useState('');

  const atualizarTurno = (i: number, parte: Partial<Turno>) =>
    setTurnos((ts) => ts.map((t, j) => (j === i ? { ...t, ...parte } : t)));

  async function salvarHorario(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    setAviso(null);
    const parsed = novaConfiguracaoSchema.safeParse({ vigenteDesde, turnos });
    if (!parsed.success) {
      setErro(parsed.error.issues[0]?.message ?? 'Confira os dados.');
      return;
    }
    try {
      await definirFuncionamento(parsed.data);
      setAviso(`Novo horário em vigor a partir de ${brData(vigenteDesde)}.`);
      await recarregar();
    } catch (e2) {
      setErro(mensagemDeErro(e2));
    }
  }

  async function salvarExcecao(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    setAviso(null);
    const parsed = excecaoDataSchema.safeParse({
      data: exData,
      tipo: exTipo,
      inicio: exTipo === 'HORARIO_ESPECIAL' ? exInicio : null,
      fim: exTipo === 'HORARIO_ESPECIAL' ? exFim : null,
      motivo: exMotivo,
    });
    if (!parsed.success) {
      setErro(parsed.error.issues[0]?.message ?? 'Confira os dados.');
      return;
    }
    try {
      await criarExcecao(parsed.data);
      setAviso(`Exceção registrada para ${brData(exData)}.`);
      setExMotivo('');
      await recarregar();
    } catch (e2) {
      setErro(mensagemDeErro(e2));
    }
  }

  const mensagem = erro ?? erroCarga;
  return (
    <>
      <CabecalhoDePagina
        titulo="Funcionamento"
        descricao="Horário padrão por dia da semana e exceções em datas específicas."
        abas={ABAS_COWORKING}
        atual="/coworking/funcionamento"
        ariaAbas="Coworking"
      />
      {mensagem ? <Alerta>{mensagem}</Alerta> : null}
      {aviso ? (
        <div role="status" className="mn-alert mn-alert-success">
          <div className="mn-alert-body">{aviso}</div>
        </div>
      ) : null}

      <section className="app-bloco" aria-labelledby="titulo-vigente">
        <h2 id="titulo-vigente" className="mn-h2">
          Horário em vigor
        </h2>
        <form
          className="mn-form"
          onSubmit={(e) => {
            e.preventDefault();
            void recarregar();
          }}
        >
          <Campo
            id="consulta-data"
            rotulo="Consultar numa data"
            type="date"
            value={consulta}
            onChange={(e) => setConsulta(e.target.value)}
          />
          <div className="mn-form-actions">
            <button type="submit" className="mn-btn mn-btn-secondary">
              Consultar
            </button>
          </div>
        </form>
        {dados ? (
          <>
            <p>
              Em {brData(dados.data)}
              {dados.vigenteDesde
                ? `, vale o horário com início em ${brData(dados.vigenteDesde)}`
                : ', não há horário configurado'}
              .
            </p>
            {dados.feriado ? <p>Feriado: {dados.feriado.descricao}.</p> : null}
            {dados.turnos.length > 0 ? (
              <div className="mn-table-wrap">
                <table className="mn-table">
                  <caption className="mn-visually-hidden">Turnos do horário em vigor</caption>
                  <thead>
                    <tr>
                      <th scope="col">Dia</th>
                      <th scope="col">Turno</th>
                      <th scope="col">Início</th>
                      <th scope="col">Fim</th>
                      <th scope="col">Reserva</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dados.turnos.map((t, i) => (
                      <tr key={`${t.diaSemana}-${t.inicio}-${i}`}>
                        <td>{DIAS_DA_SEMANA[t.diaSemana]}</td>
                        <td>{t.nome}</td>
                        <td>{t.inicio}</td>
                        <td>{t.fim}</td>
                        <td>{t.exigeReserva ? 'Exige reserva' : 'Livre'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
            {dados.excecoes.length > 0 ? (
              <ul>
                {dados.excecoes.map((x) => (
                  <li key={x.id}>
                    {x.tipo === 'FECHADO' ? 'Fechado' : `Horário especial ${x.inicio}–${x.fim}`}:{' '}
                    {x.motivo}
                  </li>
                ))}
              </ul>
            ) : null}
          </>
        ) : null}
      </section>

      <section className="app-bloco" aria-labelledby="titulo-novo-horario">
        <h2 id="titulo-novo-horario" className="mn-h2">
          Definir novo horário
        </h2>
        <form className="mn-card mn-form" onSubmit={salvarHorario}>
          <Campo
            id="vigente-desde"
            rotulo="Vale a partir de"
            ajuda="O horário anterior continua valendo até o dia anterior a esta data."
            type="date"
            required
            value={vigenteDesde}
            onChange={(e) => setVigenteDesde(e.target.value)}
          />
          {turnos.map((t, i) => (
            <fieldset key={i} className="mn-fieldset">
              <legend className="mn-label">Turno {i + 1}</legend>
              <div className="mn-form-group">
                <label className="mn-label" htmlFor={`turno-dia-${i}`}>
                  Dia da semana
                </label>
                <select
                  id={`turno-dia-${i}`}
                  className="mn-select"
                  value={t.diaSemana}
                  onChange={(e) => atualizarTurno(i, { diaSemana: Number(e.target.value) })}
                >
                  {DIAS_DA_SEMANA.map((d, n) => (
                    <option key={d} value={n}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <Campo
                id={`turno-nome-${i}`}
                rotulo="Nome do turno"
                required
                maxLength={40}
                value={t.nome}
                onChange={(e) => atualizarTurno(i, { nome: e.target.value })}
              />
              <Campo
                id={`turno-inicio-${i}`}
                rotulo="Início"
                type="time"
                required
                value={t.inicio}
                onChange={(e) => atualizarTurno(i, { inicio: e.target.value })}
              />
              <Campo
                id={`turno-fim-${i}`}
                rotulo="Fim"
                type="time"
                required
                value={t.fim}
                onChange={(e) => atualizarTurno(i, { fim: e.target.value })}
              />
              <label className="mn-checkbox">
                <input
                  type="checkbox"
                  checked={t.exigeReserva}
                  onChange={(e) => atualizarTurno(i, { exigeReserva: e.target.checked })}
                />
                <span>Exige reserva</span>
              </label>
              {turnos.length > 1 ? (
                <button
                  type="button"
                  className="mn-btn mn-btn-sm mn-btn-outline"
                  onClick={() => setTurnos((ts) => ts.filter((_, j) => j !== i))}
                >
                  Remover turno {i + 1}
                </button>
              ) : null}
            </fieldset>
          ))}
          <div className="mn-form-actions">
            <button
              type="button"
              className="mn-btn mn-btn-outline"
              onClick={() => setTurnos((ts) => [...ts, { ...TURNO_VAZIO }])}
            >
              Adicionar turno
            </button>
            <button type="submit" className="mn-btn mn-btn-primary">
              Salvar horário
            </button>
          </div>
        </form>
      </section>

      <section className="app-bloco" aria-labelledby="titulo-excecao">
        <h2 id="titulo-excecao" className="mn-h2">
          Exceção em uma data
        </h2>
        <form className="mn-card mn-form" onSubmit={salvarExcecao}>
          <Campo
            id="excecao-data"
            rotulo="Data"
            type="date"
            required
            value={exData}
            onChange={(e) => setExData(e.target.value)}
          />
          <div className="mn-form-group">
            <label className="mn-label" htmlFor="excecao-tipo">
              Tipo
            </label>
            <select
              id="excecao-tipo"
              className="mn-select"
              value={exTipo}
              onChange={(e) => setExTipo(e.target.value as 'FECHADO' | 'HORARIO_ESPECIAL')}
            >
              <option value="FECHADO">Fechado</option>
              <option value="HORARIO_ESPECIAL">Horário especial</option>
            </select>
          </div>
          {exTipo === 'HORARIO_ESPECIAL' ? (
            <>
              <Campo
                id="excecao-inicio"
                rotulo="Início"
                type="time"
                required
                value={exInicio}
                onChange={(e) => setExInicio(e.target.value)}
              />
              <Campo
                id="excecao-fim"
                rotulo="Fim"
                type="time"
                required
                value={exFim}
                onChange={(e) => setExFim(e.target.value)}
              />
            </>
          ) : null}
          <Campo
            id="excecao-motivo"
            rotulo="Motivo"
            required
            maxLength={255}
            value={exMotivo}
            onChange={(e) => setExMotivo(e.target.value)}
          />
          <div className="mn-form-actions">
            <button type="submit" className="mn-btn mn-btn-primary">
              Registrar exceção
            </button>
          </div>
        </form>
      </section>
    </>
  );
}
