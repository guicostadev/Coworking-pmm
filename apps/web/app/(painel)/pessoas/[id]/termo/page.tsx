'use client';

import { useParams, useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { mensagemDeErro } from '../../../../../src/api-cliente';
import { obterPessoa, registrarTermo } from '../../../../../src/api-cliente/pessoas';
import { Alerta } from '../../../../../src/ui/Alerta';
import { guardarAviso } from '../../../../../src/ui/aviso';
import { Campo } from '../../../../../src/ui/Campo';
import { BarraDoFormulario, CabecalhoDoFormulario } from '../../../../../src/ui/PaginaDeFormulario';
import { useCarregar } from '../../../../../src/ui/useCarregar';

export default function RegistrarTermoDoResponsavel() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { dados: p, erro: erroCarga } = useCarregar(() => obterPessoa(id));
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const ficha = `/pessoas/${id}`;

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErro(null);
    setEnviando(true);
    try {
      await registrarTermo(id, new FormData(e.currentTarget));
      guardarAviso('Termo do responsável registrado.');
      router.push(ficha);
    } catch (e2) {
      setErro(mensagemDeErro(e2));
      setEnviando(false);
    }
  }

  const mensagem = erro ?? erroCarga;
  return (
    <>
      <CabecalhoDoFormulario
        titulo="Registrar termo do responsável"
        descricao="Enquanto o termo não for registrado, a pessoa não pode ser indicada."
        lista={{ rotulo: 'Pessoas', href: '/pessoas' }}
        intermediarios={[{ rotulo: p?.nome ?? 'Pessoa', href: ficha }]}
      />
      {mensagem ? <Alerta>{mensagem}</Alerta> : null}
      <form className="mn-card mn-form" onSubmit={enviar} aria-label="Termo do responsável">
        <Campo
          id="responsavelNome"
          name="responsavelNome"
          rotulo="Nome do responsável"
          required
          minLength={3}
          autoComplete="off"
        />
        <Campo
          id="responsavelCpf"
          name="responsavelCpf"
          rotulo="CPF do responsável"
          inputMode="numeric"
          required
          autoComplete="off"
        />
        <Campo
          id="parentesco"
          name="parentesco"
          rotulo="Parentesco"
          required
          minLength={2}
          maxLength={40}
        />
        <Campo
          id="arquivo"
          name="arquivo"
          rotulo="Termo assinado (JPEG ou PNG, até 5 MB)"
          type="file"
          accept="image/jpeg,image/png"
          required
        />
        <BarraDoFormulario voltarHref={ficha} rotuloSalvar="Registrar termo" enviando={enviando} />
      </form>
    </>
  );
}
