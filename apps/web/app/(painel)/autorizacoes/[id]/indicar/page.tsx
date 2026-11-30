'use client';

import { useParams, useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { mensagemDeErro } from '../../../../../src/api-cliente';
import { indicarPessoa, obterAutorizacao } from '../../../../../src/api-cliente/autorizacoes';
import type { Pessoa } from '../../../../../src/api-cliente/pessoas';
import { Alerta } from '../../../../../src/ui/Alerta';
import { guardarAviso } from '../../../../../src/ui/aviso';
import { EscolhaDePessoa } from '../../../../../src/ui/EscolhaDePessoa';
import { BarraDoFormulario, CabecalhoDoFormulario } from '../../../../../src/ui/PaginaDeFormulario';
import { useCarregar } from '../../../../../src/ui/useCarregar';

export default function IndicarPessoa() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { dados: a, erro: erroCarga } = useCarregar(() => obterAutorizacao(id));
  const [pessoa, setPessoa] = useState<Pessoa | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const ficha = `/autorizacoes/${id}`;
  const nome = a ? `Autorização de ${a.titularNome}` : 'Autorização';

  async function indicar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    if (!pessoa) {
      setErro('Escolha a pessoa a indicar.');
      return;
    }
    setEnviando(true);
    try {
      await indicarPessoa(id, pessoa.id);
      guardarAviso('Pessoa indicada. Agora o Autorizador decide.');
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
        titulo="Indicar pessoa"
        descricao="O Autorizador aprova ou recusa cada indicação."
        lista={{ rotulo: 'Autorizações', href: '/autorizacoes' }}
        intermediarios={[{ rotulo: nome, href: ficha }]}
      />
      {mensagem ? <Alerta>{mensagem}</Alerta> : null}
      <form className="mn-card mn-form" onSubmit={indicar} aria-label="Indicar pessoa">
        <EscolhaDePessoa
          prefixo="indicar"
          rotulo="Pessoa a indicar"
          aoEscolher={setPessoa}
          aoErro={setErro}
        />
        <BarraDoFormulario voltarHref={ficha} rotuloSalvar="Indicar" enviando={enviando} />
      </form>
    </>
  );
}
