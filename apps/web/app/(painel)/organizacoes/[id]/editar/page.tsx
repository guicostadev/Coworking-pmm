'use client';

import { useParams, useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { mensagemDeErro } from '../../../../../src/api-cliente';
import {
  atualizarOrganizacao,
  obterOrganizacaoCompleta,
  TIPOS_ORG,
} from '../../../../../src/api-cliente/pessoas';
import { Alerta } from '../../../../../src/ui/Alerta';
import { guardarAviso } from '../../../../../src/ui/aviso';
import { Campo } from '../../../../../src/ui/Campo';
import { BarraDoFormulario, CabecalhoDoFormulario } from '../../../../../src/ui/PaginaDeFormulario';
import { useCarregar } from '../../../../../src/ui/useCarregar';

const LISTA = '/organizacoes';

export default function EditarOrganizacao() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { dados: o, erro: erroCarga } = useCarregar(() => obterOrganizacaoCompleta(id));
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const ficha = `${LISTA}/${id}`;

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErro(null);
    const f = new FormData(e.currentTarget);
    const texto = (n: string) => String(f.get(n) ?? '').trim() || undefined;
    setEnviando(true);
    try {
      await atualizarOrganizacao(id, {
        razaoSocial: texto('razaoSocial'),
        nomeFantasia: texto('nomeFantasia'),
        email: texto('email'),
        telefone: texto('telefone'),
        projetoNome: texto('projetoNome'),
        projetoDescricao: texto('projetoDescricao'),
      });
      guardarAviso('Organização atualizada.');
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
        titulo="Editar organização"
        descricao="O CNPJ e o tipo identificam a organização e não podem ser alterados."
        lista={{ rotulo: 'Organizações', href: LISTA }}
        intermediarios={[{ rotulo: o?.razaoSocial ?? 'Organização', href: ficha }]}
      />
      {mensagem ? <Alerta>{mensagem}</Alerta> : null}
      {o ? (
        <form
          className="mn-card mn-form"
          onSubmit={enviar}
          aria-label="Dados da organização"
          key={o.id}
        >
          <Campo
            id="org-tipo"
            rotulo="Tipo"
            disabled
            readOnly
            value={TIPOS_ORG[o.tipo]}
            onChange={() => undefined}
          />
          <Campo
            id="org-cnpj"
            rotulo="CNPJ"
            disabled
            readOnly
            value={o.cnpj}
            onChange={() => undefined}
          />
          <Campo
            id="org-razao"
            name="razaoSocial"
            rotulo="Razão social"
            required
            minLength={2}
            maxLength={150}
            defaultValue={o.razaoSocial}
          />
          <Campo
            id="org-fantasia"
            name="nomeFantasia"
            rotulo="Nome fantasia (opcional)"
            maxLength={150}
            defaultValue={o.nomeFantasia ?? ''}
          />
          <Campo
            id="org-email"
            name="email"
            rotulo="E-mail (opcional)"
            type="email"
            defaultValue={o.email ?? ''}
          />
          <Campo
            id="org-telefone"
            name="telefone"
            rotulo="Telefone (opcional)"
            type="tel"
            maxLength={30}
            defaultValue={o.telefone ?? ''}
          />
          <Campo
            id="org-projeto"
            name="projetoNome"
            rotulo="Projeto (opcional)"
            maxLength={120}
            defaultValue={o.projetoNome ?? ''}
          />
          <Campo
            id="org-projeto-desc"
            name="projetoDescricao"
            rotulo="Descrição do projeto (opcional)"
            maxLength={500}
            defaultValue={o.projetoDescricao ?? ''}
          />
          <BarraDoFormulario
            voltarHref={ficha}
            rotuloSalvar="Salvar organização"
            enviando={enviando}
          />
        </form>
      ) : null}
    </>
  );
}
