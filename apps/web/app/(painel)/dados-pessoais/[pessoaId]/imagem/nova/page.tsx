'use client';

import { useParams, useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { mensagemDeErro } from '../../../../../../src/api-cliente';
import { autorizarImagem } from '../../../../../../src/api-cliente/lgpd';
import { obterPessoa } from '../../../../../../src/api-cliente/pessoas';
import { Alerta } from '../../../../../../src/ui/Alerta';
import { guardarAviso } from '../../../../../../src/ui/aviso';
import { Campo } from '../../../../../../src/ui/Campo';
import {
  BarraDoFormulario,
  CabecalhoDoFormulario,
} from '../../../../../../src/ui/PaginaDeFormulario';
import { useCarregar } from '../../../../../../src/ui/useCarregar';

export default function NovaAutorizacaoDeImagem() {
  const { pessoaId } = useParams<{ pessoaId: string }>();
  const router = useRouter();
  const pessoa = useCarregar(() => obterPessoa(pessoaId));
  const [data, setData] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const volta = `/dados-pessoais/${pessoaId}`;

  async function salvar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    setEnviando(true);
    try {
      await autorizarImagem(pessoaId, data);
      guardarAviso('Autorização de imagem registrada.');
      router.push(volta);
    } catch (e2) {
      setErro(mensagemDeErro(e2));
      setEnviando(false);
    }
  }

  const mensagem = erro ?? pessoa.erro;
  return (
    <>
      <CabecalhoDoFormulario
        titulo="Registrar autorização de imagem"
        lista={{ rotulo: 'Dados pessoais', href: '/dados-pessoais' }}
        intermediarios={[{ rotulo: pessoa.dados?.nome ?? 'Pessoa', href: volta }]}
      />
      {mensagem ? <Alerta>{mensagem}</Alerta> : null}
      <form
        className="mn-card mn-form"
        onSubmit={salvar}
        aria-label="Registrar autorização de imagem"
      >
        <Campo
          id="img-data"
          rotulo="Data da autorização"
          type="date"
          required
          value={data}
          onChange={(e) => setData(e.target.value)}
        />
        <BarraDoFormulario
          voltarHref={volta}
          rotuloSalvar="Registrar autorização"
          enviando={enviando}
        />
      </form>
    </>
  );
}
