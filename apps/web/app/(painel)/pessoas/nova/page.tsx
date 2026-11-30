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
        setExistente(e2.detalhe.campos?.pessoaId ?? null);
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
      />
      {erro ? <Alerta>{erro}</Alerta> : null}
      {existente ? (
        <p>
          <Link className="mn-btn mn-btn-outline" href={`/pessoas/${existente}`}>
            Abrir cadastro existente
          </Link>
        </p>
      ) : null}
      <form className="mn-form" onSubmit={enviar} aria-label="Dados da pessoa">
        <Campo
          id="nomeCompleto"
          name="nomeCompleto"
          rotulo="Nome completo"
          required
          minLength={3}
          maxLength={150}
          autoComplete="off"
        />
        <Campo
          id="nomeSocial"
          name="nomeSocial"
          rotulo="Nome social (opcional)"
          maxLength={150}
          autoComplete="off"
        />
        <Campo id="cpf" name="cpf" rotulo="CPF" inputMode="numeric" required autoComplete="off" />
        <Campo
          id="nascimento"
          name="nascimento"
          rotulo="Data de nascimento"
          type="date"
          required
          autoComplete="off"
        />
        <Campo id="email" name="email" rotulo="E-mail" type="email" required autoComplete="off" />
        <Campo
          id="telefone"
          name="telefone"
          rotulo="Telefone com DDD"
          type="tel"
          required
          autoComplete="off"
        />
        <Selecao
          id="perfil"
          name="perfil"
          rotulo="Perfil"
          vazio="Escolha o perfil"
          required
          opcoes={Object.entries(PERFIS).map(([valor, rotulo]) => ({ valor, rotulo }))}
        />
        <Campo id="projetoNome" name="projetoNome" rotulo="Projeto (opcional)" maxLength={120} />
        <Campo
          id="projetoDescricao"
          name="projetoDescricao"
          rotulo="Descrição do projeto (opcional)"
          maxLength={500}
        />
        <Campo
          id="foto"
          name="foto"
          rotulo="Foto (JPEG ou PNG, até 5 MB)"
          ajuda="A foto aparece para a recepção na consulta de acesso."
          type="file"
          accept="image/jpeg,image/png"
        />
        <div className="mn-form-actions">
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
