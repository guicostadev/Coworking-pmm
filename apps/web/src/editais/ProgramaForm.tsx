'use client';

import { programaSchema } from '@coworking/contratos';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { mensagemDeErro } from '../api-cliente';
import { alterarPrograma, criarPrograma, type Programa } from '../api-cliente/editais';
import { Alerta } from '../ui/Alerta';
import { guardarAviso } from '../ui/aviso';
import { Campo } from '../ui/Campo';
import { BarraDoFormulario } from '../ui/PaginaDeFormulario';

export const LISTA_DE_PROGRAMAS = '/editais/programas';

/** Formulário de programa, usado nas telas de cadastro e de edição. */
export function ProgramaForm({ inicial }: { inicial?: Programa }) {
  const router = useRouter();
  const [nome, setNome] = useState(inicial?.nome ?? '');
  const [descricao, setDescricao] = useState(inicial?.descricao ?? '');
  const [ativo, setAtivo] = useState(inicial?.ativo ?? true);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    const parsed = programaSchema.safeParse({ nome, descricao: descricao || null, ativo });
    if (!parsed.success) {
      setErro(parsed.error.issues[0]?.message ?? 'Confira os dados.');
      return;
    }
    setEnviando(true);
    try {
      if (inicial) await alterarPrograma(inicial.id, parsed.data);
      else await criarPrograma(parsed.data);
      guardarAviso(inicial ? 'Programa salvo.' : 'Programa cadastrado.');
      router.push(LISTA_DE_PROGRAMAS);
    } catch (e2) {
      setErro(mensagemDeErro(e2));
      setEnviando(false);
    }
  }

  return (
    <>
      {erro ? <Alerta>{erro}</Alerta> : null}
      <form className="mn-card mn-form" onSubmit={enviar} aria-label="Dados do programa">
        <Campo
          id="programa-nome"
          rotulo="Nome"
          required
          maxLength={120}
          value={nome}
          onChange={(e) => setNome(e.target.value)}
        />
        <Campo
          id="programa-descricao"
          rotulo="Descrição"
          maxLength={2000}
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
        />
        {inicial ? (
          <label className="mn-checkbox">
            <input type="checkbox" checked={ativo} onChange={(e) => setAtivo(e.target.checked)} />
            <span>Programa ativo</span>
          </label>
        ) : null}
        <BarraDoFormulario
          voltarHref={LISTA_DE_PROGRAMAS}
          rotuloSalvar={inicial ? 'Salvar programa' : 'Cadastrar programa'}
          enviando={enviando}
        />
      </form>
    </>
  );
}
