'use client';

import { useParams, useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { mensagemDeErro } from '../../../../../../src/api-cliente';
import { julgarRecurso } from '../../../../../../src/api-cliente/decisoes';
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

export default function JulgarRecurso() {
  const { pessoaId, decisaoId } = useParams<{ pessoaId: string; decisaoId: string }>();
  const router = useRouter();
  const pessoa = useCarregar(() => obterPessoa(pessoaId));
  const [resultado, setResultado] = useState<'PROVIDO' | 'NAO_PROVIDO'>('PROVIDO');
  const [data, setData] = useState('');
  const [fundamentacao, setFundamentacao] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const historico = `/decisoes/${pessoaId}`;

  async function salvar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    setEnviando(true);
    try {
      const r = await julgarRecurso(decisaoId, { resultado, dataDecisao: data, fundamentacao });
      guardarAviso(
        r.restabelecida
          ? 'Recurso provido: a vaga e o acesso foram restabelecidos.'
          : 'Resultado do recurso registrado.',
      );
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
        titulo="Julgar recurso"
        lista={{ rotulo: 'Decisões', href: '/decisoes' }}
        intermediarios={[{ rotulo: pessoa.dados?.nome ?? 'Pessoa', href: historico }]}
      />
      {mensagem ? <Alerta>{mensagem}</Alerta> : null}
      <form className="mn-card mn-form" aria-label="Julgar recurso" onSubmit={salvar}>
        <Selecao
          id="jul-resultado"
          rotulo="Resultado do recurso"
          value={resultado}
          onChange={(e) => setResultado(e.target.value as 'PROVIDO' | 'NAO_PROVIDO')}
          opcoes={[
            { valor: 'PROVIDO', rotulo: 'Provido' },
            { valor: 'NAO_PROVIDO', rotulo: 'Não provido' },
          ]}
        />
        <Campo
          id="jul-data"
          rotulo="Data do julgamento"
          type="date"
          required
          value={data}
          onChange={(e) => setData(e.target.value)}
        />
        <Campo
          id="jul-fund"
          rotulo="Fundamentação do julgamento"
          required
          maxLength={1000}
          value={fundamentacao}
          onChange={(e) => setFundamentacao(e.target.value)}
        />
        <BarraDoFormulario
          voltarHref={historico}
          rotuloSalvar="Registrar julgamento"
          enviando={enviando}
        />
      </form>
    </>
  );
}
