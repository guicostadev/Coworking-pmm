'use client';

import { useParams, useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { mensagemDeErro } from '../../../../../src/api-cliente';
import {
  listarPessoas,
  obterOrganizacao,
  vincularPessoa,
  type Pessoa,
} from '../../../../../src/api-cliente/pessoas';
import { Alerta } from '../../../../../src/ui/Alerta';
import { guardarAviso } from '../../../../../src/ui/aviso';
import { Campo } from '../../../../../src/ui/Campo';
import { BarraDoFormulario, CabecalhoDoFormulario } from '../../../../../src/ui/PaginaDeFormulario';
import { Selecao } from '../../../../../src/ui/Selecao';
import { useCarregar } from '../../../../../src/ui/useCarregar';

export default function VincularPessoa() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { dados: o, erro: erroCarga } = useCarregar(() => obterOrganizacao(id));
  const [erro, setErro] = useState<string | null>(null);
  const [termo, setTermo] = useState('');
  const [achadas, setAchadas] = useState<Pessoa[] | null>(null);
  const [pessoaId, setPessoaId] = useState('');
  const [papel, setPapel] = useState<'RESPONSAVEL' | 'INTEGRANTE'>('RESPONSAVEL');
  const [enviando, setEnviando] = useState(false);
  const ficha = `/organizacoes/${id}`;
  const nome = o ? o.razaoSocial : 'Organização';

  async function procurar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    try {
      setAchadas((await listarPessoas({ busca: termo.trim() })).itens);
      setPessoaId('');
    } catch (e2) {
      setErro(mensagemDeErro(e2));
    }
  }

  async function vincular(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    setEnviando(true);
    try {
      await vincularPessoa(id, pessoaId, papel);
      guardarAviso('Pessoa vinculada.');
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
        titulo="Vincular pessoa"
        descricao="Busque a pessoa cadastrada e escolha o papel dela na organização."
        lista={{ rotulo: 'Organizações', href: '/organizacoes' }}
        intermediarios={[{ rotulo: nome, href: ficha }]}
      />
      {mensagem ? <Alerta>{mensagem}</Alerta> : null}
      <form
        className="mn-card mn-form"
        onSubmit={procurar}
        role="search"
        aria-label="Buscar pessoa para vincular"
      >
        <Campo
          id="vinc-busca"
          rotulo="Nome, e-mail ou projeto da pessoa"
          value={termo}
          onChange={(e) => setTermo(e.target.value)}
        />
        <div className="mn-form-actions">
          <button type="submit" className="mn-btn mn-btn-secondary">
            Procurar
          </button>
        </div>
      </form>
      {achadas && achadas.length === 0 ? <p>Nenhuma pessoa encontrada.</p> : null}
      {achadas && achadas.length > 0 ? (
        <form
          className="mn-card mn-form"
          aria-label="Vincular pessoa escolhida"
          onSubmit={vincular}
        >
          <Selecao
            id="vinc-pessoa"
            rotulo="Pessoa"
            vazio="Escolha a pessoa"
            required
            value={pessoaId}
            onChange={(e) => setPessoaId(e.target.value)}
            opcoes={achadas.map((p) => ({ valor: p.id, rotulo: `${p.nome} (${p.cpfMascarado})` }))}
          />
          <Selecao
            id="vinc-papel"
            rotulo="Papel"
            value={papel}
            onChange={(e) => setPapel(e.target.value as 'RESPONSAVEL' | 'INTEGRANTE')}
            opcoes={[
              { valor: 'RESPONSAVEL', rotulo: 'Responsável' },
              { valor: 'INTEGRANTE', rotulo: 'Integrante' },
            ]}
          />
          <BarraDoFormulario voltarHref={ficha} rotuloSalvar="Vincular" enviando={enviando} />
        </form>
      ) : null}
    </>
  );
}
