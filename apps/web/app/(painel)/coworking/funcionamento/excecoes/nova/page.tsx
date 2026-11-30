'use client';

import { excecaoDataSchema } from '@coworking/contratos';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { mensagemDeErro } from '../../../../../../src/api-cliente';
import { criarExcecao } from '../../../../../../src/api-cliente/coworking';
import { Alerta } from '../../../../../../src/ui/Alerta';
import { guardarAviso } from '../../../../../../src/ui/aviso';
import { Campo } from '../../../../../../src/ui/Campo';
import {
  BarraDoFormulario,
  CabecalhoDoFormulario,
} from '../../../../../../src/ui/PaginaDeFormulario';

const LISTA = '/coworking/funcionamento';
const brData = (iso: string) => iso.split('-').reverse().join('/');

export default function NovaExcecao() {
  const router = useRouter();
  const [data, setData] = useState('');
  const [tipo, setTipo] = useState<'FECHADO' | 'HORARIO_ESPECIAL'>('FECHADO');
  const [inicio, setInicio] = useState('');
  const [fim, setFim] = useState('');
  const [motivo, setMotivo] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    const parsed = excecaoDataSchema.safeParse({
      data,
      tipo,
      inicio: tipo === 'HORARIO_ESPECIAL' ? inicio : null,
      fim: tipo === 'HORARIO_ESPECIAL' ? fim : null,
      motivo,
    });
    if (!parsed.success) {
      setErro(parsed.error.issues[0]?.message ?? 'Confira os dados.');
      return;
    }
    setEnviando(true);
    try {
      await criarExcecao(parsed.data);
      guardarAviso(`Exceção registrada para ${brData(data)}.`);
      router.push(LISTA);
    } catch (e2) {
      setErro(mensagemDeErro(e2));
      setEnviando(false);
    }
  }

  return (
    <>
      <CabecalhoDoFormulario
        titulo="Nova exceção"
        descricao="Fechamento ou horário especial em uma data específica."
        lista={{ rotulo: 'Funcionamento', href: LISTA }}
      />
      {erro ? <Alerta>{erro}</Alerta> : null}
      <form className="mn-card mn-form" onSubmit={enviar} aria-label="Dados da exceção">
        <Campo
          id="excecao-data"
          rotulo="Data"
          type="date"
          required
          value={data}
          onChange={(e) => setData(e.target.value)}
        />
        <div className="mn-form-group">
          <label className="mn-label" htmlFor="excecao-tipo">
            Tipo
          </label>
          <select
            id="excecao-tipo"
            className="mn-select"
            value={tipo}
            onChange={(e) => setTipo(e.target.value as 'FECHADO' | 'HORARIO_ESPECIAL')}
          >
            <option value="FECHADO">Fechado</option>
            <option value="HORARIO_ESPECIAL">Horário especial</option>
          </select>
        </div>
        {tipo === 'HORARIO_ESPECIAL' ? (
          <>
            <Campo
              id="excecao-inicio"
              rotulo="Início"
              type="time"
              required
              value={inicio}
              onChange={(e) => setInicio(e.target.value)}
            />
            <Campo
              id="excecao-fim"
              rotulo="Fim"
              type="time"
              required
              value={fim}
              onChange={(e) => setFim(e.target.value)}
            />
          </>
        ) : null}
        <Campo
          id="excecao-motivo"
          rotulo="Motivo"
          required
          maxLength={255}
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
        />
        <BarraDoFormulario
          voltarHref={LISTA}
          rotuloSalvar="Registrar exceção"
          enviando={enviando}
        />
      </form>
    </>
  );
}
