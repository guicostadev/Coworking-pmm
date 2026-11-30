'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { ErroDaApi, mensagemDeErro } from '../../../../src/api-cliente';
import { criarPessoa, PERFIS } from '../../../../src/api-cliente/pessoas';
import { Alerta } from '../../../../src/ui/Alerta';
import { CabecalhoDePagina } from '../../../../src/ui/CabecalhoDePagina';
import { Campo } from '../../../../src/ui/Campo';
import { Selecao } from '../../../../src/ui/Selecao';

export default function NovaPessoa() {
  const router = useRouter();
  const [erro, setErro] = useState<string | null>(null);
  const [existente, setExistente] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErro(null);
    setExistente(null);
    const dados = new FormData(e.currentTarget);
    if (dados.get('foto') instanceof File && (dados.get('foto') as File).size === 0)
      dados.delete('foto');
    setEnviando(true);
    try {
      const nova = await criarPessoa(dados);
      router.push(`/pessoas/${nova.id}`);
    } catch (e2) {
      setErro(mensagemDeErro(e2));
      if (e2 instanceof ErroDaApi && e2.detalhe.codigo === 'CPF_JA_CADASTRADO') {
        setExistente(e2.detalhe.pessoaId ?? null);
      }
    } finally {
      setEnviando(false);
    }
  }

  return (
    <>
      <CabecalhoDePagina
        titulo="Cadastrar pessoa"
        descricao="Depois do cadastro a pessoa fica sem autorização; menores precisam do termo do responsável."
        trilha={[
          { rotulo: 'Início', href: '/painel' },
          { rotulo: 'Pessoas', href: '/pessoas' },
          { rotulo: 'Cadastrar pessoa' },
        ]}
      />
      {erro ? <Alerta>{erro}</Alerta> : null}
      {existente ? (
        <p>
          <Link className="mn-btn mn-btn-outline" href={`/pessoas/${existente}`}>
            Abrir cadastro existente
          </Link>
        </p>
      ) : null}
      <form className="mn-card mn-form" onSubmit={enviar} aria-label="Dados da pessoa">
        <fieldset className="mn-fieldset">
          <legend className="mn-legend">Identificação</legend>
          <div className="mn-form-grid">
            <Campo
              id="nomeCompleto"
              name="nomeCompleto"
              grupo="mn-col-8"
              rotulo="Nome completo"
              required
              minLength={3}
              maxLength={150}
              autoComplete="off"
            />
            <Campo
              id="nomeSocial"
              name="nomeSocial"
              grupo="mn-col-4"
              rotulo="Nome social (opcional)"
              maxLength={150}
              autoComplete="off"
            />
            <Campo
              id="cpf"
              name="cpf"
              grupo="mn-col-6"
              rotulo="CPF"
              inputMode="numeric"
              required
              autoComplete="off"
            />
            <Campo
              id="nascimento"
              name="nascimento"
              grupo="mn-col-6"
              rotulo="Data de nascimento"
              type="date"
              required
              autoComplete="off"
            />
          </div>
        </fieldset>

        <fieldset className="mn-fieldset">
          <legend className="mn-legend">Contato</legend>
          <div className="mn-form-grid">
            <Campo
              id="email"
              name="email"
              grupo="mn-col-6"
              rotulo="E-mail"
              type="email"
              required
              autoComplete="off"
            />
            <Campo
              id="telefone"
              name="telefone"
              grupo="mn-col-6"
              rotulo="Telefone com DDD"
              type="tel"
              required
              autoComplete="off"
            />
          </div>
        </fieldset>

        <fieldset className="mn-fieldset">
          <legend className="mn-legend">Perfil e projeto</legend>
          <div className="mn-form-grid">
            <Selecao
              id="perfil"
              name="perfil"
              grupo="mn-col-6"
              rotulo="Perfil"
              vazio="Escolha o perfil"
              required
              opcoes={Object.entries(PERFIS).map(([valor, rotulo]) => ({ valor, rotulo }))}
            />
            <Campo
              id="projetoNome"
              name="projetoNome"
              grupo="mn-col-6"
              rotulo="Projeto (opcional)"
              maxLength={120}
            />
            <Campo
              id="projetoDescricao"
              name="projetoDescricao"
              grupo="mn-col-12"
              rotulo="Descrição do projeto (opcional)"
              maxLength={500}
            />
            <Campo
              id="foto"
              name="foto"
              grupo="mn-col-12"
              rotulo="Foto (JPEG ou PNG, até 5 MB)"
              ajuda="A foto aparece para a recepção na consulta de acesso."
              type="file"
              accept="image/jpeg,image/png"
            />
          </div>
        </fieldset>

        <div className="mn-form-actions">
          <Link href="/pessoas" className="mn-btn mn-btn-outline mn-form-actions-start">
            Cancelar
          </Link>
          <button
            type="submit"
            className="mn-btn mn-btn-primary"
            disabled={enviando}
            aria-busy={enviando}
          >
            Cadastrar
          </button>
        </div>
      </form>
    </>
  );
}
