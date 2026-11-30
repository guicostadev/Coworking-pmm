'use client';

import { useParams, useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { mensagemDeErro } from '../../../../../src/api-cliente';
import {
  registrarDecisao,
  ROTULO_DECISAO,
  type TipoDecisao,
} from '../../../../../src/api-cliente/decisoes';
import { carregarContexto } from '../../../../../src/decisoes/contexto';
import { Alerta } from '../../../../../src/ui/Alerta';
import { guardarAviso } from '../../../../../src/ui/aviso';
import { Campo } from '../../../../../src/ui/Campo';
import { BarraDoFormulario, CabecalhoDoFormulario } from '../../../../../src/ui/PaginaDeFormulario';
import { Selecao } from '../../../../../src/ui/Selecao';
import { useCarregar } from '../../../../../src/ui/useCarregar';

export default function NovaDecisao() {
  const { pessoaId } = useParams<{ pessoaId: string }>();
  const router = useRouter();
  const { dados: ctx, erro: erroCarga } = useCarregar(() => carregarContexto(pessoaId));
  const [tipo, setTipo] = useState<TipoDecisao>('ADVERTENCIA');
  const [processoSei, setProcessoSei] = useState('');
  const [autoridade, setAutoridade] = useState('');
  const [dataDecisao, setDataDecisao] = useState('');
  const [fundamentacao, setFundamentacao] = useState('');
  const [efeitoInicio, setEfeitoInicio] = useState('');
  const [dias, setDias] = useState('');
  const [intimacaoEm, setIntimacaoEm] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const historico = `/decisoes/${pessoaId}`;

  async function registrar(e: FormEvent) {
    e.preventDefault();
    if (!ctx) return;
    setErro(null);
    const alvo =
      tipo === 'REVOGACAO'
        ? { autorizacaoId: ctx.autorizacaoId ?? undefined }
        : { indicacaoId: ctx.indicacaoId ?? undefined };
    setEnviando(true);
    try {
      await registrarDecisao({
        tipo,
        alvo,
        processoSei,
        autoridade,
        dataDecisao: dataDecisao || undefined,
        fundamentacao,
        efeitoInicio: tipo !== 'ADVERTENCIA' && efeitoInicio ? efeitoInicio : undefined,
        suspensaoDias: tipo === 'SUSPENSAO' && dias ? Number(dias) : undefined,
        intimacaoEm: tipo === 'DESCREDENCIAMENTO' && intimacaoEm ? intimacaoEm : undefined,
      });
      guardarAviso(`${ROTULO_DECISAO[tipo]} registrada.`);
      router.push(historico);
    } catch (e2) {
      setErro(mensagemDeErro(e2));
      setEnviando(false);
    }
  }

  const mensagem = erro ?? erroCarga;
  return (
    <>
      <CabecalhoDoFormulario
        titulo="Registrar decisão"
        descricao="O efeito no acesso é imediato; a autoridade e o processo SEI ficam registrados."
        lista={{ rotulo: 'Decisões', href: '/decisoes' }}
        intermediarios={[{ rotulo: ctx?.pessoa.nome ?? 'Pessoa', href: historico }]}
      />
      {mensagem ? <Alerta>{mensagem}</Alerta> : null}
      {ctx && !ctx.indicacaoId ? (
        <Alerta>
          Esta pessoa não tem indicação em autorização, então só há histórico para consultar.
        </Alerta>
      ) : null}
      {ctx?.indicacaoId ? (
        <form className="mn-card mn-form" onSubmit={registrar} aria-label="Nova decisão">
          <Selecao
            id="dec-tipo"
            rotulo="Tipo de decisão"
            value={tipo}
            onChange={(e) => setTipo(e.target.value as TipoDecisao)}
            opcoes={(Object.keys(ROTULO_DECISAO) as TipoDecisao[]).map((t) => ({
              valor: t,
              rotulo: ROTULO_DECISAO[t],
            }))}
          />
          <Campo
            id="dec-sei"
            rotulo="Processo SEI"
            required
            maxLength={30}
            value={processoSei}
            onChange={(e) => setProcessoSei(e.target.value)}
          />
          <Campo
            id="dec-autoridade"
            rotulo="Autoridade"
            required
            maxLength={120}
            value={autoridade}
            onChange={(e) => setAutoridade(e.target.value)}
          />
          <Campo
            id="dec-data"
            rotulo="Data da decisão"
            type="date"
            required
            value={dataDecisao}
            onChange={(e) => setDataDecisao(e.target.value)}
          />
          <Campo
            id="dec-fund"
            rotulo="Fundamentação"
            required
            maxLength={1000}
            value={fundamentacao}
            onChange={(e) => setFundamentacao(e.target.value)}
          />
          {tipo === 'SUSPENSAO' ? (
            <Campo
              id="dec-dias"
              rotulo="Dias de suspensão"
              ajuda="De 5 a 30 dias."
              type="number"
              min={1}
              value={dias}
              onChange={(e) => setDias(e.target.value)}
            />
          ) : null}
          {tipo !== 'ADVERTENCIA' ? (
            <Campo
              id="dec-efeito"
              rotulo="Início do efeito"
              ajuda="Data em que a decisão passa a valer."
              type="date"
              required
              value={efeitoInicio}
              onChange={(e) => setEfeitoInicio(e.target.value)}
            />
          ) : null}
          {tipo === 'DESCREDENCIAMENTO' ? (
            <Campo
              id="dec-intimacao"
              rotulo="Data da intimação (opcional)"
              ajuda="Sem data, vale a data da decisão."
              type="date"
              value={intimacaoEm}
              onChange={(e) => setIntimacaoEm(e.target.value)}
            />
          ) : null}
          <BarraDoFormulario
            voltarHref={historico}
            rotuloSalvar="Registrar decisão"
            enviando={enviando}
          />
        </form>
      ) : null}
    </>
  );
}
