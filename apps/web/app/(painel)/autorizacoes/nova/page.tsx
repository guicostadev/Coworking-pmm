'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { mensagemDeErro } from '../../../../src/api-cliente';
import { emitirAutorizacao, opcoesDeEmissao } from '../../../../src/api-cliente/autorizacoes';
import {
  listarOrganizacoes,
  type Organizacao,
  type Pessoa,
} from '../../../../src/api-cliente/pessoas';
import { Alerta } from '../../../../src/ui/Alerta';
import { CabecalhoDePagina } from '../../../../src/ui/CabecalhoDePagina';
import { Campo } from '../../../../src/ui/Campo';
import { EscolhaDePessoa } from '../../../../src/ui/EscolhaDePessoa';
import { Selecao } from '../../../../src/ui/Selecao';
import { useCarregar } from '../../../../src/ui/useCarregar';

export default function EmitirAutorizacao() {
  const router = useRouter();
  const opcoes = useCarregar(opcoesDeEmissao);
  const [erro, setErro] = useState<string | null>(null);
  const [tipoTitular, setTipoTitular] = useState<'PESSOA' | 'ORGANIZACAO'>('PESSOA');
  const [pessoa, setPessoa] = useState<Pessoa | null>(null);
  const [termoOrg, setTermoOrg] = useState('');
  const [organizacoes, setOrganizacoes] = useState<Organizacao[] | null>(null);
  const [organizacaoId, setOrganizacaoId] = useState('');
  const [tipoVinculo, setTipoVinculo] = useState<'EDITAL' | 'ACAO'>('EDITAL');
  const [editalId, setEditalId] = useState('');
  const [modalidadeId, setModalidadeId] = useState('');
  const [acaoId, setAcaoId] = useState('');
  const [inicio, setInicio] = useState('');
  const [fim, setFim] = useState('');
  const [enviando, setEnviando] = useState(false);

  const edital = opcoes.dados?.editais.find((e) => e.id === editalId);

  async function procurarOrganizacao() {
    setErro(null);
    try {
      setOrganizacoes((await listarOrganizacoes(termoOrg.trim())).itens);
      setOrganizacaoId('');
    } catch (e) {
      setErro(mensagemDeErro(e));
    }
  }

  async function emitir(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    const titularId = tipoTitular === 'PESSOA' ? pessoa?.id : organizacaoId;
    if (!titularId) {
      setErro(`Escolha ${tipoTitular === 'PESSOA' ? 'a pessoa' : 'a organização'} titular.`);
      return;
    }
    if (tipoVinculo === 'EDITAL' ? !editalId || !modalidadeId : !acaoId) {
      setErro(tipoVinculo === 'EDITAL' ? 'Escolha o edital e a modalidade.' : 'Escolha a ação.');
      return;
    }
    setEnviando(true);
    try {
      const nova = await emitirAutorizacao({
        titular: tipoTitular === 'PESSOA' ? { pessoaId: titularId } : { organizacaoId: titularId },
        vinculo: tipoVinculo === 'EDITAL' ? { editalId, modalidadeId } : { acaoId },
        inicio: inicio || undefined,
        fim: fim || undefined,
      });
      router.push(`/autorizacoes/${nova.id}`);
    } catch (e2) {
      setErro(mensagemDeErro(e2));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <>
      <CabecalhoDePagina
        titulo="Emitir autorização"
        trilha={[
          { rotulo: 'Início', href: '/painel' },
          { rotulo: 'Autorizações', href: '/autorizacoes' },
          { rotulo: 'Emitir autorização' },
        ]}
        descricao="Depois de emitir, indique as pessoas; o Autorizador aprova cada indicação."
      />
      {(erro ?? opcoes.erro) ? <Alerta>{erro ?? opcoes.erro}</Alerta> : null}
      <form className="mn-card mn-form" onSubmit={emitir} aria-label="Dados da autorização">
        <fieldset className="mn-fieldset">
          <legend className="mn-label">Titular</legend>
          <Selecao
            id="titular-tipo"
            rotulo="Tipo de titular"
            value={tipoTitular}
            onChange={(e) => setTipoTitular(e.target.value as 'PESSOA' | 'ORGANIZACAO')}
            opcoes={[
              { valor: 'PESSOA', rotulo: 'Pessoa' },
              { valor: 'ORGANIZACAO', rotulo: 'Organização' },
            ]}
          />
          {tipoTitular === 'PESSOA' ? (
            <EscolhaDePessoa
              prefixo="titular"
              rotulo="Pessoa titular"
              aoEscolher={setPessoa}
              aoErro={setErro}
            />
          ) : (
            <div role="group" aria-label="Organização titular">
              <Campo
                id="titular-org-busca"
                rotulo="Buscar organização (razão social, nome fantasia, CNPJ ou projeto)"
                value={termoOrg}
                onChange={(e) => setTermoOrg(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void procurarOrganizacao();
                  }
                }}
              />
              <button
                type="button"
                className="mn-btn mn-btn-secondary"
                onClick={() => void procurarOrganizacao()}
              >
                Procurar organização
              </button>
              {organizacoes && organizacoes.length === 0 ? (
                <p>Nenhuma organização encontrada.</p>
              ) : null}
              {organizacoes && organizacoes.length > 0 ? (
                <Selecao
                  id="titular-org"
                  rotulo="Organização titular"
                  vazio="Escolha"
                  value={organizacaoId}
                  onChange={(e) => setOrganizacaoId(e.target.value)}
                  opcoes={organizacoes.map((o) => ({
                    valor: o.id,
                    rotulo: `${o.razaoSocial} (${o.cnpj})`,
                  }))}
                />
              ) : null}
            </div>
          )}
        </fieldset>

        <fieldset className="mn-fieldset">
          <legend className="mn-label">Vínculo</legend>
          <Selecao
            id="vinculo-tipo"
            rotulo="Tipo de vínculo"
            value={tipoVinculo}
            onChange={(e) => setTipoVinculo(e.target.value as 'EDITAL' | 'ACAO')}
            opcoes={[
              { valor: 'EDITAL', rotulo: 'Edital e modalidade' },
              { valor: 'ACAO', rotulo: 'Ação de instituição' },
            ]}
          />
          {tipoVinculo === 'EDITAL' ? (
            <>
              <Selecao
                id="vinculo-edital"
                rotulo="Edital"
                vazio="Escolha o edital"
                value={editalId}
                onChange={(e) => {
                  setEditalId(e.target.value);
                  setModalidadeId('');
                }}
                opcoes={(opcoes.dados?.editais ?? []).map((ed) => ({
                  valor: ed.id,
                  rotulo: `${ed.numero}/${ed.ano} — ${ed.programa}`,
                }))}
              />
              <Selecao
                id="vinculo-modalidade"
                rotulo="Modalidade"
                vazio="Escolha a modalidade"
                value={modalidadeId}
                onChange={(e) => setModalidadeId(e.target.value)}
                opcoes={(edital?.modalidades ?? []).map((m) => ({ valor: m.id, rotulo: m.nome }))}
              />
            </>
          ) : (
            <Selecao
              id="vinculo-acao"
              rotulo="Ação"
              vazio="Escolha a ação"
              value={acaoId}
              onChange={(e) => setAcaoId(e.target.value)}
              opcoes={(opcoes.dados?.acoes ?? []).map((a) => ({
                valor: a.id,
                rotulo: `${a.nome} — ${a.instituicao}`,
              }))}
            />
          )}
        </fieldset>

        <Campo
          id="aut-inicio"
          rotulo="Início (opcional)"
          ajuda="Sem data, vale a partir de hoje."
          type="date"
          value={inicio}
          onChange={(e) => setInicio(e.target.value)}
        />
        <Campo
          id="aut-fim"
          rotulo="Fim (opcional)"
          ajuda="Sem data, vale a vigência padrão do edital ou o período da ação."
          type="date"
          value={fim}
          onChange={(e) => setFim(e.target.value)}
        />
        <div className="mn-form-actions">
          <button
            type="submit"
            className="mn-btn mn-btn-primary"
            disabled={enviando}
            aria-busy={enviando}
          >
            Emitir autorização
          </button>
        </div>
      </form>
    </>
  );
}
