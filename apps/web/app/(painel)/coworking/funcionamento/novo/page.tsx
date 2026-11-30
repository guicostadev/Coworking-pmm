'use client';

import { novaConfiguracaoSchema } from '@coworking/contratos';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { mensagemDeErro } from '../../../../../src/api-cliente';
import {
  definirFuncionamento,
  DIAS_DA_SEMANA,
  type Turno,
} from '../../../../../src/api-cliente/coworking';
import { Alerta } from '../../../../../src/ui/Alerta';
import { guardarAviso } from '../../../../../src/ui/aviso';
import { Campo } from '../../../../../src/ui/Campo';
import { BarraDoFormulario, CabecalhoDoFormulario } from '../../../../../src/ui/PaginaDeFormulario';

const LISTA = '/coworking/funcionamento';
const brData = (iso: string) => iso.split('-').reverse().join('/');
const TURNO_VAZIO: Turno = {
  diaSemana: 1,
  nome: '',
  inicio: '08:00',
  fim: '12:00',
  exigeReserva: false,
};

export default function NovoHorario() {
  const router = useRouter();
  const [vigenteDesde, setVigenteDesde] = useState('');
  const [turnos, setTurnos] = useState<Turno[]>([{ ...TURNO_VAZIO }]);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const atualizarTurno = (i: number, parte: Partial<Turno>) =>
    setTurnos((ts) => ts.map((t, j) => (j === i ? { ...t, ...parte } : t)));

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    const parsed = novaConfiguracaoSchema.safeParse({ vigenteDesde, turnos });
    if (!parsed.success) {
      setErro(parsed.error.issues[0]?.message ?? 'Confira os dados.');
      return;
    }
    setEnviando(true);
    try {
      await definirFuncionamento(parsed.data);
      guardarAviso(`Novo horário em vigor a partir de ${brData(vigenteDesde)}.`);
      router.push(LISTA);
    } catch (e2) {
      setErro(mensagemDeErro(e2));
      setEnviando(false);
    }
  }

  return (
    <>
      <CabecalhoDoFormulario
        titulo="Novo horário"
        descricao="O horário anterior continua valendo até o dia anterior à data de início."
        lista={{ rotulo: 'Funcionamento', href: LISTA }}
      />
      {erro ? <Alerta>{erro}</Alerta> : null}
      <form className="mn-card mn-form" onSubmit={enviar} aria-label="Dados do horário">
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
        </div>
        <BarraDoFormulario voltarHref={LISTA} rotuloSalvar="Salvar horário" enviando={enviando} />
      </form>
    </>
  );
}
