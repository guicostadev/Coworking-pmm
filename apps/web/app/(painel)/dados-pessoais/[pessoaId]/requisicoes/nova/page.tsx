'use client';

import { TIPOS_REQUISICAO_DADOS, type TipoRequisicaoDados } from '@coworking/contratos';
import { useParams, useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { mensagemDeErro } from '../../../../../../src/api-cliente';
import { registrarRequisicao, ROTULO_REQUISICAO } from '../../../../../../src/api-cliente/lgpd';
import { obterPessoa } from '../../../../../../src/api-cliente/pessoas';
import { Alerta } from '../../../../../../src/ui/Alerta';
import { guardarAviso } from '../../../../../../src/ui/aviso';
import { Campo } from '../../../../../../src/ui/Campo';
import {
  BarraDoFormulario,
  CabecalhoDoFormulario,
} from '../../../../../../src/ui/PaginaDeFormulario';
import { Selecao } from '../../../../../../src/ui/Selecao';
import { useCarregar } from '../../../../../../src/ui/useCarregar';

export default function NovaRequisicao() {
  const { pessoaId } = useParams<{ pessoaId: string }>();
  const router = useRouter();
  const pessoa = useCarregar(() => obterPessoa(pessoaId));
  const [tipo, setTipo] = useState<TipoRequisicaoDados>('ACESSO');
  const [protocolo, setProtocolo] = useState('');
  const [solicitante, setSolicitante] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const volta = `/dados-pessoais/${pessoaId}`;

  async function salvar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    setEnviando(true);
    try {
      await registrarRequisicao({ pessoaId, tipo, protocolo, solicitante });
      guardarAviso('Requisição registrada.');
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
        titulo="Registrar requisição"
        lista={{ rotulo: 'Dados pessoais', href: '/dados-pessoais' }}
        intermediarios={[{ rotulo: pessoa.dados?.nome ?? 'Pessoa', href: volta }]}
      />
      {mensagem ? <Alerta>{mensagem}</Alerta> : null}
      <form className="mn-card mn-form" onSubmit={salvar} aria-label="Registrar requisição">
        <Selecao
          id="req-tipo"
          rotulo="Tipo de requisição"
          value={tipo}
          onChange={(e) => setTipo(e.target.value as TipoRequisicaoDados)}
          opcoes={TIPOS_REQUISICAO_DADOS.map((t) => ({ valor: t, rotulo: ROTULO_REQUISICAO[t]! }))}
        />
        <Campo
          id="req-protocolo"
          rotulo="Número do protocolo"
          required
          maxLength={60}
          value={protocolo}
          onChange={(e) => setProtocolo(e.target.value)}
        />
        <Campo
          id="req-solicitante"
          rotulo="Quem solicitou"
          required
          maxLength={150}
          value={solicitante}
          onChange={(e) => setSolicitante(e.target.value)}
        />
        <BarraDoFormulario
          voltarHref={volta}
          rotuloSalvar="Registrar requisição"
          enviando={enviando}
        />
      </form>
    </>
  );
}
