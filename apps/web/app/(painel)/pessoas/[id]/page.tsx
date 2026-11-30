'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { mensagemDeErro } from '../../../../src/api-cliente';
import {
  obterFichaCompleta,
  obterPessoa,
  PERFIS,
  registrarTermo,
  urlDaFoto,
  type PessoaCompleta,
} from '../../../../src/api-cliente/pessoas';
import { podeUsar, useEu } from '../../../../src/painel/EuContexto';
import { brData, SituacaoDeAcesso } from '../../../../src/pessoas/SituacaoDeAcesso';
import { Alerta } from '../../../../src/ui/Alerta';
import { CabecalhoDePagina } from '../../../../src/ui/CabecalhoDePagina';
import { Campo } from '../../../../src/ui/Campo';
import { useCarregar } from '../../../../src/ui/useCarregar';

export default function FichaDaPessoa() {
  const { id } = useParams<{ id: string }>();
  const eu = useEu();
  const { dados: p, erro: erroCarga, recarregar } = useCarregar(() => obterPessoa(id));
  const [completa, setCompleta] = useState<PessoaCompleta | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  async function abrirCompleta() {
    setErro(null);
    try {
      setCompleta(await obterFichaCompleta(id));
    } catch (e) {
      setErro(mensagemDeErro(e));
    }
  }

  async function enviarTermo(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErro(null);
    setAviso(null);
    try {
      await registrarTermo(id, new FormData(e.currentTarget));
      setAviso('Termo do responsável registrado.');
      await recarregar();
    } catch (e2) {
      setErro(mensagemDeErro(e2));
    }
  }

  const mensagem = erro ?? erroCarga;
  return (
    <>
      <CabecalhoDePagina
        titulo={p ? p.nome : 'Pessoa'}
        trilha={[
          { rotulo: 'Início', href: '/painel' },
          { rotulo: 'Pessoas', href: '/pessoas' },
          { rotulo: p ? p.nome : 'Pessoa' },
        ]}
        descricao={p ? (PERFIS[p.perfil] ?? p.perfil) : undefined}
      />
      {mensagem ? <Alerta>{mensagem}</Alerta> : null}
      {aviso ? (
        <div role="status" className="mn-alert mn-alert-success">
          <div className="mn-alert-body">{aviso}</div>
        </div>
      ) : null}

      {p ? (
        <>
          {p.temFoto ? (
            <img
              src={urlDaFoto(p.id)}
              alt={`Foto de ${p.nome}`}
              width={160}
              height={160}
              style={{ objectFit: 'cover', borderRadius: 'var(--radius-md)' }}
            />
          ) : null}
          <dl className="mn-bloco">
            <dt>Situação de acesso</dt>
            <dd>
              <SituacaoDeAcesso pessoa={p} />
            </dd>
            <dt>Nome completo</dt>
            <dd>{p.nomeCompleto}</dd>
            <dt>CPF</dt>
            <dd>{completa ? completa.cpf : p.cpfMascarado}</dd>
            <dt>E-mail</dt>
            <dd>{p.email}</dd>
            {completa ? (
              <>
                <dt>Nascimento</dt>
                <dd>{brData(completa.nascimento)}</dd>
                <dt>Telefone</dt>
                <dd>{completa.telefone}</dd>
              </>
            ) : null}
            {p.projetoNome ? (
              <>
                <dt>Projeto</dt>
                <dd>{p.projetoNome}</dd>
              </>
            ) : null}
            <dt>Cadastro</dt>
            <dd>{p.menor ? 'Menor de 18 anos' : 'Maior de idade'}</dd>
          </dl>

          {p.alertaHistorico ? (
            <div role="note" className="mn-alert mn-alert-warning">
              <div className="mn-alert-body">
                Histórico:{' '}
                {p.alertaHistorico
                  .map(
                    (h) =>
                      `${h.tipo === 'REVOGACAO' ? 'revogação' : 'descredenciamento'} em ${brData(h.dataDecisao)}`,
                  )
                  .join('; ')}
                . É um alerta, não bloqueia nova indicação.
              </div>
            </div>
          ) : null}

          {!completa && podeUsar(eu, 'ver_ficha_completa') ? (
            <p>
              <button type="button" className="mn-btn mn-btn-outline" onClick={abrirCompleta}>
                Ver ficha completa
              </button>{' '}
              <span className="mn-form-hint">
                A abertura da ficha completa fica registrada no log.
              </span>
            </p>
          ) : null}

          <section className="mn-bloco" aria-labelledby="titulo-vinculos">
            <h2 id="titulo-vinculos" className="mn-h2">
              Organizações
            </h2>
            {p.vinculos.length === 0 ? <p>Sem vínculo com organização.</p> : null}
            <ul>
              {p.vinculos.map((v) => (
                <li key={v.id}>
                  <Link href={`/organizacoes/${v.organizacaoId}`}>{v.razaoSocial}</Link>,{' '}
                  {v.papel === 'RESPONSAVEL' ? 'responsável' : 'integrante'}, desde{' '}
                  {brData(v.inicio)}
                  {v.fim ? ` até ${brData(v.fim)}` : ''}
                </li>
              ))}
            </ul>
          </section>

          {p.menor ? (
            <section className="mn-bloco" aria-labelledby="titulo-termo">
              <h2 id="titulo-termo" className="mn-h2">
                Termo do responsável
              </h2>
              {p.termoResponsavel ? (
                <p>
                  Registrado em{' '}
                  {p.termoResponsavel.registradoEm.slice(0, 10).split('-').reverse().join('/')} por{' '}
                  {p.termoResponsavel.responsavelNome} ({p.termoResponsavel.parentesco}).
                </p>
              ) : podeUsar(eu, 'registrar_termo_responsavel') ? (
                <form
                  className="mn-card mn-form"
                  onSubmit={enviarTermo}
                  aria-label="Termo do responsável"
                >
                  <p>Enquanto o termo não for registrado, a pessoa não pode ser indicada.</p>
                  <Campo
                    id="responsavelNome"
                    name="responsavelNome"
                    rotulo="Nome do responsável"
                    required
                    minLength={3}
                    autoComplete="off"
                  />
                  <Campo
                    id="responsavelCpf"
                    name="responsavelCpf"
                    rotulo="CPF do responsável"
                    inputMode="numeric"
                    required
                    autoComplete="off"
                  />
                  <Campo
                    id="parentesco"
                    name="parentesco"
                    rotulo="Parentesco"
                    required
                    minLength={2}
                    maxLength={40}
                  />
                  <Campo
                    id="arquivo"
                    name="arquivo"
                    rotulo="Termo assinado (JPEG ou PNG, até 5 MB)"
                    type="file"
                    accept="image/jpeg,image/png"
                    required
                  />
                  <div className="mn-form-actions">
                    <button type="submit" className="mn-btn mn-btn-primary">
                      Registrar termo
                    </button>
                  </div>
                </form>
              ) : (
                <p>Aguardando o termo do responsável.</p>
              )}
            </section>
          ) : null}
        </>
      ) : null}
    </>
  );
}
