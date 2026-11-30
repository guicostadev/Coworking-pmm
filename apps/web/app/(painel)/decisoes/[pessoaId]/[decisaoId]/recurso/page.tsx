'use client';

import { useParams, useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { mensagemDeErro } from '../../../../../../src/api-cliente';
import { registrarRecurso } from '../../../../../../src/api-cliente/decisoes';
import { obterPessoa } from '../../../../../../src/api-cliente/pessoas';
import { Alerta } from '../../../../../../src/ui/Alerta';
import { guardarAviso } from '../../../../../../src/ui/aviso';
import { Campo } from '../../../../../../src/ui/Campo';
import {
  BarraDoFormulario,
  CabecalhoDoFormulario,
} from '../../../../../../src/ui/PaginaDeFormulario';
import { useCarregar } from '../../../../../../src/ui/useCarregar';

export default function RegistrarRecurso() {
  const { pessoaId, decisaoId } = useParams<{ pessoaId: string; decisaoId: string }>();
  const router = useRouter();
  const pessoa = useCarregar(() => obterPessoa(pessoaId));
  const [sei, setSei] = useState('');
  const [protocolo, setProtocolo] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const historico = `/decisoes/${pessoaId}`;

  async function salvar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    setEnviando(true);
    try {
      const r = await registrarRecurso(decisaoId, { processoSei: sei, protocoladoEm: protocolo });
      guardarAviso(r.aviso ?? 'Recurso registrado.');
      router.push(historico);
    } catch (e2) {
      setErro(mensagemDeErro(e2));
      setEnviando(false);
    }
  }

  const mensagem = erro ?? pessoa.erro;
  return (
    <>
      <CabecalhoDoFormulario
        titulo="Registrar recurso"
        lista={{ rotulo: 'Decisões', href: '/decisoes' }}
        intermediarios={[{ rotulo: pessoa.dados?.nome ?? 'Pessoa', href: historico }]}
      />
      {mensagem ? <Alerta>{mensagem}</Alerta> : null}
      <form className="mn-card mn-form" aria-label="Registrar recurso" onSubmit={salvar}>
        <Campo
          id="rec-sei"
          rotulo="Processo SEI do recurso"
          required
          maxLength={30}
          value={sei}
          onChange={(e) => setSei(e.target.value)}
        />
        <Campo
          id="rec-data"
          rotulo="Protocolado em"
          type="date"
          required
          value={protocolo}
          onChange={(e) => setProtocolo(e.target.value)}
        />
        <BarraDoFormulario
          voltarHref={historico}
          rotuloSalvar="Salvar recurso"
          enviando={enviando}
        />
      </form>
    </>
  );
}
