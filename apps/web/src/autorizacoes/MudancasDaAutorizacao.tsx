'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { mensagemDeErro } from '../api-cliente';
import {
  registrarDesistencia,
  renovarAutorizacao,
  revisarModalidade,
  substituirPessoa,
  type Autorizacao,
  type Indicacao,
} from '../api-cliente/autorizacoes';
import { listarOrganizacoes, type Organizacao, type Pessoa } from '../api-cliente/pessoas';
import { Alerta } from '../ui/Alerta';
import { Campo } from '../ui/Campo';
import { EscolhaDePessoa } from '../ui/EscolhaDePessoa';
import { Selecao } from '../ui/Selecao';

interface Props {
  autorizacao: Autorizacao;
  aoMudar: () => Promise<void> | void;
}

/** Revisão de modalidade, renovação, substituição e desistência (FR-024 a FR-027). */
export function MudancasDaAutorizacao({ autorizacao: a, aoMudar }: Props) {
  const router = useRouter();
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  async function executar(acao: () => Promise<unknown>, texto: string, depois?: () => void) {
    setErro(null);
    setAviso(null);
    try {
      await acao();
      setAviso(texto);
      depois?.();
      await aoMudar();
    } catch (e) {
      setErro(mensagemDeErro(e));
    }
  }

  // revisão
  const [modNova, setModNova] = useState('');
  const [efeitoEm, setEfeitoEm] = useState('');
  const [motivoRev, setMotivoRev] = useState('');
  // renovação
  const [novoFim, setNovoFim] = useState('');
  const [termoOrg, setTermoOrg] = useState('');
  const [orgs, setOrgs] = useState<Organizacao[] | null>(null);
  const [orgId, setOrgId] = useState('');
  // desistência
  const [dataDes, setDataDes] = useState('');
  const [motivoDes, setMotivoDes] = useState('');
  // substituição
  const [saindo, setSaindo] = useState('');
  const [dataSaida, setDataSaida] = useState('');
  const [entra, setEntra] = useState<Pessoa | null>(null);

  const aprovadas: Indicacao[] = a.indicacoes.filter(
    (i) => i.situacaoBase === 'APROVADA' && !i.retiradaEm,
  );

  async function procurarOrg() {
    setErro(null);
    try {
      setOrgs((await listarOrganizacoes(termoOrg.trim())).itens);
      setOrgId('');
    } catch (e) {
      setErro(mensagemDeErro(e));
    }
  }

  const revisar = (e: FormEvent) => {
    e.preventDefault();
    void executar(
      () => revisarModalidade(a.id, { modalidadeNovaId: modNova, efeitoEm, motivo: motivoRev }),
      'Revisão de modalidade registrada.',
      () => setMotivoRev(''),
    );
  };
  const renovar = (e: FormEvent) => {
    e.preventDefault();
    setErro(null);
    setAviso(null);
    renovarAutorizacao(a.id, { novoFim, titularPjId: orgId || undefined })
      .then((nova) => router.push(`/autorizacoes/${nova.id}`))
      .catch((e2: unknown) => setErro(mensagemDeErro(e2)));
  };
  const desistir = (e: FormEvent) => {
    e.preventDefault();
    void executar(
      () => registrarDesistencia(a.id, { data: dataDes, motivo: motivoDes }),
      'Desistência registrada.',
      () => setMotivoDes(''),
    );
  };
  const substituir = (e: FormEvent) => {
    e.preventDefault();
    if (!saindo || !entra) {
      setErro('Escolha quem sai e quem entra.');
      return;
    }
    void executar(
      () => substituirPessoa(saindo, { dataSaida, pessoaEntraId: entra.id }),
      'Substituição registrada. Quem entra aguarda aprovação.',
    );
  };

  if (a.encerradaEm) return null;

  return (
    <section className="app-bloco" aria-labelledby="titulo-mudancas">
      <h2 id="titulo-mudancas" className="mn-h2">
        Mudanças na autorização
      </h2>
      {erro ? <Alerta>{erro}</Alerta> : null}
      {aviso ? (
        <div role="status" className="mn-alert mn-alert-success">
          <div className="mn-alert-body">{aviso}</div>
        </div>
      ) : null}

      {a.modalidadesDoEdital.length > 0 ? (
        <form className="mn-form" onSubmit={revisar} aria-label="Revisar modalidade">
          <h3 className="mn-h3">Revisar modalidade</h3>
          <Selecao
            id="rev-modalidade"
            rotulo="Nova modalidade"
            vazio="Escolha"
            required
            value={modNova}
            onChange={(e) => setModNova(e.target.value)}
            opcoes={a.modalidadesDoEdital.map((m) => ({ valor: m.id, rotulo: m.nome }))}
          />
          <Campo
            id="rev-efeito"
            rotulo="Vale a partir de"
            type="date"
            required
            value={efeitoEm}
            onChange={(e) => setEfeitoEm(e.target.value)}
          />
          <Campo
            id="rev-motivo"
            rotulo="Motivo da revisão"
            required
            maxLength={255}
            value={motivoRev}
            onChange={(e) => setMotivoRev(e.target.value)}
          />
          <div className="mn-form-actions">
            <button type="submit" className="mn-btn mn-btn-secondary">
              Registrar revisão
            </button>
          </div>
        </form>
      ) : null}

      <form className="mn-form" onSubmit={renovar} aria-label="Renovar autorização">
        <h3 className="mn-h3">Renovar</h3>
        <Campo
          id="ren-fim"
          rotulo="Novo fim"
          type="date"
          required
          value={novoFim}
          onChange={(e) => setNovoFim(e.target.value)}
        />
        <Campo
          id="ren-org-busca"
          rotulo="Organização titular (só se o edital exigir PJ)"
          value={termoOrg}
          onChange={(e) => setTermoOrg(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void procurarOrg();
            }
          }}
        />
        <button type="button" className="mn-btn mn-btn-outline" onClick={() => void procurarOrg()}>
          Procurar organização
        </button>
        {orgs && orgs.length === 0 ? <p>Nenhuma organização encontrada.</p> : null}
        {orgs && orgs.length > 0 ? (
          <Selecao
            id="ren-org"
            rotulo="Organização escolhida"
            vazio="Nenhuma"
            value={orgId}
            onChange={(e) => setOrgId(e.target.value)}
            opcoes={orgs.map((o) => ({ valor: o.id, rotulo: `${o.razaoSocial} (${o.cnpj})` }))}
          />
        ) : null}
        <div className="mn-form-actions">
          <button type="submit" className="mn-btn mn-btn-secondary">
            Renovar autorização
          </button>
        </div>
      </form>

      {aprovadas.length > 0 ? (
        <form className="mn-form" onSubmit={substituir} aria-label="Substituir pessoa">
          <h3 className="mn-h3">Substituir pessoa</h3>
          <Selecao
            id="sub-saindo"
            rotulo="Quem sai"
            vazio="Escolha"
            value={saindo}
            onChange={(e) => setSaindo(e.target.value)}
            opcoes={aprovadas.map((i) => ({ valor: i.id, rotulo: i.pessoaNome }))}
          />
          <Campo
            id="sub-data"
            rotulo="Data de saída"
            type="date"
            required
            value={dataSaida}
            onChange={(e) => setDataSaida(e.target.value)}
          />
          <EscolhaDePessoa
            prefixo="sub-entra"
            rotulo="Quem entra"
            aoEscolher={setEntra}
            aoErro={setErro}
          />
          <div className="mn-form-actions">
            <button type="submit" className="mn-btn mn-btn-secondary">
              Registrar substituição
            </button>
          </div>
        </form>
      ) : null}

      <form className="mn-form" onSubmit={desistir} aria-label="Registrar desistência">
        <h3 className="mn-h3">Desistência</h3>
        <Campo
          id="des-data"
          rotulo="Data da desistência"
          type="date"
          required
          value={dataDes}
          onChange={(e) => setDataDes(e.target.value)}
        />
        <Campo
          id="des-motivo"
          rotulo="Motivo da desistência"
          required
          maxLength={255}
          value={motivoDes}
          onChange={(e) => setMotivoDes(e.target.value)}
        />
        <div className="mn-form-actions">
          <button type="submit" className="mn-btn mn-btn-outline-danger">
            Registrar desistência
          </button>
        </div>
      </form>
    </section>
  );
}
