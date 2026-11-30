'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { mensagemDeErro } from '../../../../src/api-cliente';
import {
  obterFichaCompleta,
  obterPessoa,
  PERFIS,
  urlDaFoto,
  type PessoaCompleta,
} from '../../../../src/api-cliente/pessoas';
import { podeUsar, useEu } from '../../../../src/painel/EuContexto';
import { AlertaDeHistorico } from '../../../../src/pessoas/AlertaDeHistorico';
import { brData, SituacaoDeAcesso } from '../../../../src/pessoas/SituacaoDeAcesso';
import { Alerta } from '../../../../src/ui/Alerta';
import { AvisoDeSucesso } from '../../../../src/ui/AvisoDeSucesso';
import { CabecalhoDePagina } from '../../../../src/ui/CabecalhoDePagina';
import { useCarregar } from '../../../../src/ui/useCarregar';

export default function FichaDaPessoa() {
  const { id } = useParams<{ id: string }>();
  const eu = useEu();
  const { dados: p, erro: erroCarga } = useCarregar(() => obterPessoa(id));
  const [completa, setCompleta] = useState<PessoaCompleta | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  async function abrirCompleta() {
    setErro(null);
    try {
      setCompleta(await obterFichaCompleta(id));
    } catch (e) {
      setErro(mensagemDeErro(e));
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
        acao={
          podeUsar(eu, 'cadastrar_pessoas') && podeUsar(eu, 'ver_ficha_completa') ? (
            <Link className="mn-btn mn-btn-outline" href={`/pessoas/${id}/editar`}>
              Editar pessoa
            </Link>
          ) : null
        }
      />
      {mensagem ? <Alerta>{mensagem}</Alerta> : null}
      <AvisoDeSucesso />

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
          <dl className="app-bloco">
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

          <AlertaDeHistorico historico={p.alertaHistorico} sujeito="pessoa" />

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

          <section className="app-bloco" aria-labelledby="titulo-vinculos">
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
            <section className="app-bloco" aria-labelledby="titulo-termo">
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
                <>
                  <p>Enquanto o termo não for registrado, a pessoa não pode ser indicada.</p>
                  <Link className="mn-btn mn-btn-primary" href={`/pessoas/${id}/termo`}>
                    Registrar termo
                  </Link>
                </>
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
