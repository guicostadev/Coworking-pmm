'use client';

import { useParams, useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { mensagemDeErro } from '../../../../../src/api-cliente';
import {
  atualizarPessoa,
  obterFichaCompleta,
  PERFIS,
} from '../../../../../src/api-cliente/pessoas';
import { Alerta } from '../../../../../src/ui/Alerta';
import { guardarAviso } from '../../../../../src/ui/aviso';
import { Campo } from '../../../../../src/ui/Campo';
import { BarraDoFormulario, CabecalhoDoFormulario } from '../../../../../src/ui/PaginaDeFormulario';
import { Selecao } from '../../../../../src/ui/Selecao';
import { useCarregar } from '../../../../../src/ui/useCarregar';

export default function EditarPessoa() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  // Abre a ficha completa (auditada), porque o formulário precisa de nascimento e telefone.
  const { dados: p, erro: erroCarga } = useCarregar(() => obterFichaCompleta(id));
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const ficha = `/pessoas/${id}`;

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErro(null);
    const dados = new FormData(e.currentTarget);
    if (dados.get('foto') instanceof File && (dados.get('foto') as File).size === 0)
      dados.delete('foto');
    setEnviando(true);
    try {
      await atualizarPessoa(id, dados);
      guardarAviso('Cadastro atualizado.');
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
        titulo="Editar pessoa"
        descricao="O CPF identifica a pessoa e não pode ser alterado. A abertura desta tela fica registrada no log de auditoria."
        lista={{ rotulo: 'Pessoas', href: '/pessoas' }}
        intermediarios={[{ rotulo: p?.nome ?? 'Pessoa', href: ficha }]}
      />
      {mensagem ? <Alerta>{mensagem}</Alerta> : null}
      {p ? (
        <form className="mn-card mn-form" onSubmit={enviar} aria-label="Dados da pessoa" key={p.id}>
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
                defaultValue={p.nomeCompleto}
              />
              <Campo
                id="nomeSocial"
                name="nomeSocial"
                grupo="mn-col-4"
                rotulo="Nome social (opcional)"
                maxLength={150}
                autoComplete="off"
                defaultValue={p.nomeSocial ?? ''}
              />
              <Campo
                id="cpf"
                grupo="mn-col-6"
                rotulo="CPF"
                disabled
                readOnly
                value={p.cpfMascarado}
                onChange={() => undefined}
              />
              <Campo
                id="nascimento"
                name="nascimento"
                grupo="mn-col-6"
                rotulo="Data de nascimento"
                type="date"
                required
                autoComplete="off"
                defaultValue={p.nascimento}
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
                defaultValue={p.email}
              />
              <Campo
                id="telefone"
                name="telefone"
                grupo="mn-col-6"
                rotulo="Telefone com DDD"
                type="tel"
                required
                autoComplete="off"
                defaultValue={p.telefone}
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
                required
                defaultValue={p.perfil}
                opcoes={Object.entries(PERFIS).map(([valor, rotulo]) => ({ valor, rotulo }))}
              />
              <Campo
                id="projetoNome"
                name="projetoNome"
                grupo="mn-col-6"
                rotulo="Projeto (opcional)"
                maxLength={120}
                defaultValue={p.projetoNome ?? ''}
              />
              <Campo
                id="projetoDescricao"
                name="projetoDescricao"
                grupo="mn-col-12"
                rotulo="Descrição do projeto (opcional)"
                maxLength={500}
                defaultValue={p.projetoDescricao ?? ''}
              />
              <Campo
                id="foto"
                name="foto"
                grupo="mn-col-12"
                rotulo="Nova foto (JPEG ou PNG, até 5 MB)"
                ajuda={
                  p.temFoto
                    ? 'Deixe em branco para manter a foto atual.'
                    : 'A pessoa ainda não tem foto.'
                }
                type="file"
                accept="image/jpeg,image/png"
              />
            </div>
          </fieldset>

          <BarraDoFormulario voltarHref={ficha} rotuloSalvar="Salvar pessoa" enviando={enviando} />
        </form>
      ) : null}
    </>
  );
}
