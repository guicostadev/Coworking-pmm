'use client';

import type { FeriadoEntrada } from '@coworking/contratos';
import { feriadoSchema } from '@coworking/contratos';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { mensagemDeErro } from '../../../../../src/api-cliente';
import { criarFeriado } from '../../../../../src/api-cliente/coworking';
import { Alerta } from '../../../../../src/ui/Alerta';
import { guardarAviso } from '../../../../../src/ui/aviso';
import { Campo } from '../../../../../src/ui/Campo';
import { BarraDoFormulario, CabecalhoDoFormulario } from '../../../../../src/ui/PaginaDeFormulario';
import { ABRANGENCIAS } from '../../../../../src/coworking/abrangencias';

const LISTA = '/coworking/feriados';

export default function NovoFeriado() {
  const router = useRouter();
  const [data, setData] = useState('');
  const [descricao, setDescricao] = useState('');
  const [abrangencia, setAbrangencia] = useState<FeriadoEntrada['abrangencia']>('MUNICIPAL');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: FormEvent) {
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
      guardarAviso('Feriado cadastrado.');
      router.push(LISTA);
    } catch (e2) {
      setErro(mensagemDeErro(e2));
      setEnviando(false);
    }
  }

  return (
    <>
      <CabecalhoDoFormulario
        titulo="Novo feriado"
        descricao="Os feriados entram na contagem de dias úteis dos prazos de recurso."
        lista={{ rotulo: 'Feriados', href: LISTA }}
      />
      {erro ? <Alerta>{erro}</Alerta> : null}
      <form className="mn-card mn-form" onSubmit={enviar} aria-label="Dados do feriado">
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
        <BarraDoFormulario
          voltarHref={LISTA}
          rotuloSalvar="Cadastrar feriado"
          enviando={enviando}
        />
      </form>
    </>
  );
}
