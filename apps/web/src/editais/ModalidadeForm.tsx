'use client';

import { modalidadeSchema, type ModalidadeEntrada } from '@coworking/contratos';
import { useState, type FormEvent } from 'react';
import type { Modalidade } from '../api-cliente/editais';
import { Campo } from '../ui/Campo';
import { BarraDoFormulario } from '../ui/PaginaDeFormulario';

interface Props {
  /** Nomes dos turnos do horário de funcionamento em vigor. */
  turnosDisponiveis: string[];
  inicial?: Modalidade;
  rotuloBotao: string;
  prefixo: string;
  /** Para onde Cancelar volta (a ficha do edital). */
  voltarHref: string;
  aoSalvar: (corpo: ModalidadeEntrada) => Promise<void>;
  aoErro: (mensagem: string) => void;
}

/** Formulário de modalidade (frequência, carga semanal em horas, turnos e vagas). */
export function ModalidadeForm({
  turnosDisponiveis,
  inicial,
  rotuloBotao,
  prefixo,
  voltarHref,
  aoSalvar,
  aoErro,
}: Props) {
  const [nome, setNome] = useState(inicial?.nome ?? '');
  const [dias, setDias] = useState(String(inicial?.frequenciaMinDias ?? 1));
  const [horas, setHoras] = useState(inicial ? String(inicial.cargaHorariaSemanalMin / 60) : '');
  const [turnos, setTurnos] = useState<string[]>(inicial?.turnos ?? []);
  const [vagas, setVagas] = useState(String(inicial?.vagas ?? ''));
  const [enviando, setEnviando] = useState(false);

  const alternarTurno = (t: string) =>
    setTurnos((atual) => (atual.includes(t) ? atual.filter((x) => x !== t) : [...atual, t]));

  async function enviar(e: FormEvent) {
    e.preventDefault();
    const parsed = modalidadeSchema.safeParse({
      nome,
      frequenciaMinDias: Number(dias),
      cargaHorariaSemanalMin: Math.round(Number(horas) * 60),
      turnos,
      vagas: Number(vagas),
    });
    if (!parsed.success) {
      aoErro(parsed.error.issues[0]?.message ?? 'Confira os dados da modalidade.');
      return;
    }
    setEnviando(true);
    try {
      await aoSalvar(parsed.data);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form className="mn-card mn-form" onSubmit={enviar} aria-label={`Modalidade ${prefixo}`}>
      <Campo
        id={`${prefixo}-nome`}
        rotulo="Nome da modalidade"
        required
        maxLength={80}
        value={nome}
        onChange={(e) => setNome(e.target.value)}
      />
      <Campo
        id={`${prefixo}-dias`}
        rotulo="Frequência mínima (dias por semana)"
        type="number"
        min={1}
        max={7}
        required
        value={dias}
        onChange={(e) => setDias(e.target.value)}
      />
      <Campo
        id={`${prefixo}-horas`}
        rotulo="Carga horária semanal (horas)"
        type="number"
        min={0.5}
        step={0.5}
        required
        value={horas}
        onChange={(e) => setHoras(e.target.value)}
      />
      <Campo
        id={`${prefixo}-vagas`}
        rotulo="Vagas da modalidade"
        type="number"
        min={0}
        required
        value={vagas}
        onChange={(e) => setVagas(e.target.value)}
      />
      <fieldset className="mn-fieldset">
        <legend className="mn-label">Turnos permitidos</legend>
        {turnosDisponiveis.length === 0 ? (
          <p className="mn-form-hint">
            Defina o horário de funcionamento para ter turnos a escolher.
          </p>
        ) : null}
        {turnosDisponiveis.map((t) => (
          <label key={t} className="mn-checkbox">
            <input type="checkbox" checked={turnos.includes(t)} onChange={() => alternarTurno(t)} />
            <span>{t}</span>
          </label>
        ))}
      </fieldset>
      <BarraDoFormulario voltarHref={voltarHref} rotuloSalvar={rotuloBotao} enviando={enviando} />
    </form>
  );
}
