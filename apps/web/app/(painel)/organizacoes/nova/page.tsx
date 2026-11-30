'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { mensagemDeErro } from '../../../../src/api-cliente';
import { criarOrganizacao, TIPOS_ORG } from '../../../../src/api-cliente/pessoas';
import { Alerta } from '../../../../src/ui/Alerta';
import { guardarAviso } from '../../../../src/ui/aviso';
import { Campo } from '../../../../src/ui/Campo';
import { BarraDoFormulario, CabecalhoDoFormulario } from '../../../../src/ui/PaginaDeFormulario';
import { Selecao } from '../../../../src/ui/Selecao';

const LISTA = '/organizacoes';

export default function NovaOrganizacao() {
  const router = useRouter();
  const [erro, setErro] = useState<string | null>(null);
  const [tipo, setTipo] = useState('STARTUP');
  const [cnpj, setCnpj] = useState('');
  const [razaoSocial, setRazaoSocial] = useState('');
  const [nomeFantasia, setNomeFantasia] = useState('');
  const [projetoNome, setProjetoNome] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function criar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    setEnviando(true);
    try {
      const nova = await criarOrganizacao({
        tipo,
        cnpj,
        razaoSocial,
        nomeFantasia: nomeFantasia || undefined,
        projetoNome: projetoNome || undefined,
      });
      guardarAviso('Organização cadastrada.');
      router.push(`${LISTA}/${nova.id}`);
    } catch (e2) {
      setErro(mensagemDeErro(e2));
      setEnviando(false);
    }
  }

  return (
    <>
      <CabecalhoDoFormulario
        titulo="Cadastrar organização"
        descricao="Organização não é usuária: quem entra no espaço são as pessoas vinculadas a ela."
        lista={{ rotulo: 'Organizações', href: LISTA }}
      />
      {erro ? <Alerta>{erro}</Alerta> : null}
      <form className="mn-card mn-form" onSubmit={criar} aria-label="Nova organização">
        <Selecao
          id="org-tipo"
          rotulo="Tipo"
          value={tipo}
          onChange={(e) => setTipo(e.target.value)}
          opcoes={Object.entries(TIPOS_ORG).map(([valor, rotulo]) => ({ valor, rotulo }))}
        />
        <Campo
          id="org-cnpj"
          rotulo="CNPJ"
          required
          autoComplete="off"
          value={cnpj}
          onChange={(e) => setCnpj(e.target.value)}
        />
        <Campo
          id="org-razao"
          rotulo="Razão social"
          required
          minLength={2}
          maxLength={150}
          value={razaoSocial}
          onChange={(e) => setRazaoSocial(e.target.value)}
        />
        <Campo
          id="org-fantasia"
          rotulo="Nome fantasia (opcional)"
          maxLength={150}
          value={nomeFantasia}
          onChange={(e) => setNomeFantasia(e.target.value)}
        />
        <Campo
          id="org-projeto"
          rotulo="Projeto (opcional)"
          maxLength={120}
          value={projetoNome}
          onChange={(e) => setProjetoNome(e.target.value)}
        />
        <BarraDoFormulario
          voltarHref={LISTA}
          rotuloSalvar="Cadastrar organização"
          enviando={enviando}
        />
      </form>
    </>
  );
}
