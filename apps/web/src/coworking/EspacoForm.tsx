'use client';

import { espacoSchema } from '@coworking/contratos';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { mensagemDeErro } from '../api-cliente';
import { alterarEspaco, criarEspaco, type Espaco } from '../api-cliente/coworking';
import { Alerta } from '../ui/Alerta';
import { guardarAviso } from '../ui/aviso';
import { Campo } from '../ui/Campo';
import { BarraDoFormulario } from '../ui/PaginaDeFormulario';

export const LISTA_DE_ESPACOS = '/coworking/espacos';

/** Formulário de espaço de trabalho, usado nas telas de cadastro e de edição. */
export function EspacoForm({ inicial }: { inicial?: Espaco }) {
  const router = useRouter();
  const [nome, setNome] = useState(inicial?.nome ?? '');
  const [capacidade, setCapacidade] = useState(String(inicial?.capacidade ?? 1));
  const [ativo, setAtivo] = useState(inicial?.ativo ?? true);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    const parsed = espacoSchema.safeParse({ nome, capacidade: Number(capacidade), ativo });
    if (!parsed.success) {
      setErro(parsed.error.issues[0]?.message ?? 'Confira os dados.');
      return;
    }
    setEnviando(true);
    try {
      if (inicial) await alterarEspaco(inicial.id, parsed.data);
      else await criarEspaco(parsed.data);
      guardarAviso(inicial ? 'Espaço salvo.' : 'Espaço cadastrado.');
      router.push(LISTA_DE_ESPACOS);
    } catch (e2) {
      setErro(mensagemDeErro(e2));
      setEnviando(false);
    }
  }

  return (
    <>
      {erro ? <Alerta>{erro}</Alerta> : null}
      <form className="mn-card mn-form" onSubmit={enviar} aria-label="Dados do espaço">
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
        {inicial ? (
          <label className="mn-checkbox">
            <input type="checkbox" checked={ativo} onChange={(e) => setAtivo(e.target.checked)} />
            <span>Espaço ativo</span>
          </label>
        ) : null}
        <BarraDoFormulario
          voltarHref={LISTA_DE_ESPACOS}
          rotuloSalvar={inicial ? 'Salvar espaço' : 'Cadastrar espaço'}
          enviando={enviando}
        />
      </form>
    </>
  );
}
