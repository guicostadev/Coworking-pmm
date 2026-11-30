'use client';

import { acaoSchema } from '@coworking/contratos';
import { useState, type FormEvent } from 'react';
import { mensagemDeErro } from '../../../../src/api-cliente';
import { DIAS_DA_SEMANA, funcionamentoEm } from '../../../../src/api-cliente/coworking';
import {
  criarAcao,
  listarAcoes,
  listarInstituicoes,
  listarProgramas,
} from '../../../../src/api-cliente/editais';
import { Alerta } from '../../../../src/ui/Alerta';
import { ABAS_EDITAIS, CabecalhoDePagina } from '../../../../src/ui/CabecalhoDePagina';
import { Campo } from '../../../../src/ui/Campo';
import { Selecao } from '../../../../src/ui/Selecao';
import { useCarregar } from '../../../../src/ui/useCarregar';
import { EstadoVazio } from '../../../../src/ui/EstadoVazio';

const brData = (iso: string) => iso.split('-').reverse().join('/');

export default function Acoes() {
  const acoes = useCarregar(listarAcoes);
  const instituicoes = useCarregar(listarInstituicoes);
  const programas = useCarregar(listarProgramas);
  const funcionamento = useCarregar(() => funcionamentoEm());
  const [erro, setErro] = useState<string | null>(null);

  const [nome, setNome] = useState('');
  const [organizacaoId, setOrganizacaoId] = useState('');
  const [programaId, setProgramaId] = useState('');
  const [inicio, setInicio] = useState('');
  const [fim, setFim] = useState('');
  const [vagas, setVagas] = useState('');
  const [horarios, setHorarios] = useState<string[]>([]); // "dia|turno"

  const opcoesHorario = (funcionamento.dados?.turnos ?? []).map((t) => ({
    chave: `${t.diaSemana}|${t.nome}`,
    rotulo: `${DIAS_DA_SEMANA[t.diaSemana]} — ${t.nome} (${t.inicio}–${t.fim})`,
  }));
  const nomeInstituicao = (id: string) =>
    instituicoes.dados?.find((o) => o.id === id)?.razaoSocial ?? '—';

  async function adicionar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    if (!organizacaoId) {
      setErro('Escolha a instituição da ação.');
      return;
    }
    const parsed = acaoSchema.safeParse({
      nome,
      organizacaoId,
      programaId: programaId || null,
      periodoInicio: inicio,
      periodoFim: fim,
      vagas: Number(vagas),
      horarios: horarios.map((h) => {
        const [dia, turno] = h.split('|');
        return { diaSemana: Number(dia), turno };
      }),
    });
    if (!parsed.success) {
      setErro(parsed.error.issues[0]?.message ?? 'Confira os dados.');
      return;
    }
    try {
      await criarAcao(parsed.data);
      setNome('');
      setHorarios([]);
      await acoes.recarregar();
    } catch (e2) {
      setErro(mensagemDeErro(e2));
    }
  }

  const mensagem = erro ?? acoes.erro ?? instituicoes.erro ?? programas.erro;
  return (
    <>
      <CabecalhoDePagina
        titulo="Ações"
        descricao="Cursos e atividades de instituições, com período, horários e vagas próprias."
        abas={ABAS_EDITAIS}
        atual="/editais/acoes"
        ariaAbas="Editais e ações"
      />
      {mensagem ? <Alerta>{mensagem}</Alerta> : null}
      <div className="app-bloco">
        {acoes.dados && acoes.dados.itens.length === 0 ? (
          <EstadoVazio titulo="Nenhuma ação cadastrada" />
        ) : null}
        {acoes.dados && acoes.dados.itens.length > 0 ? (
          <div className="mn-table-wrap">
            <table className="mn-table">
              <caption className="mn-visually-hidden">Ações cadastradas</caption>
              <thead>
                <tr>
                  <th scope="col">Ação</th>
                  <th scope="col">Instituição</th>
                  <th scope="col">Período</th>
                  <th scope="col">Vagas</th>
                </tr>
              </thead>
              <tbody>
                {acoes.dados.itens.map((a) => (
                  <tr key={a.id}>
                    <td>{a.nome}</td>
                    <td>{nomeInstituicao(a.organizacaoId)}</td>
                    <td>
                      {brData(a.periodoInicio)} a {brData(a.periodoFim)}
                    </td>
                    <td>{a.vagas}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </div>

      <section className="app-bloco" aria-labelledby="titulo-nova-acao">
        <h2 id="titulo-nova-acao" className="mn-h2">
          Nova ação
        </h2>
        <form className="mn-card mn-form" onSubmit={adicionar} aria-label="Nova ação">
          <Campo
            id="acao-nome"
            rotulo="Nome"
            required
            maxLength={120}
            value={nome}
            onChange={(e) => setNome(e.target.value)}
          />
          <Selecao
            id="acao-instituicao"
            rotulo="Instituição"
            vazio="Escolha a instituição"
            required
            value={organizacaoId}
            onChange={(e) => setOrganizacaoId(e.target.value)}
            opcoes={(instituicoes.dados ?? []).map((o) => ({ valor: o.id, rotulo: o.razaoSocial }))}
          />
          <Selecao
            id="acao-programa"
            rotulo="Programa (opcional)"
            vazio="Sem programa"
            value={programaId}
            onChange={(e) => setProgramaId(e.target.value)}
            opcoes={(programas.dados?.itens ?? []).map((p) => ({ valor: p.id, rotulo: p.nome }))}
          />
          <Campo
            id="acao-inicio"
            rotulo="Período: início"
            type="date"
            required
            value={inicio}
            onChange={(e) => setInicio(e.target.value)}
          />
          <Campo
            id="acao-fim"
            rotulo="Período: fim"
            type="date"
            required
            value={fim}
            onChange={(e) => setFim(e.target.value)}
          />
          <Campo
            id="acao-vagas"
            rotulo="Vagas"
            type="number"
            min={0}
            required
            value={vagas}
            onChange={(e) => setVagas(e.target.value)}
          />
          <fieldset className="mn-fieldset">
            <legend className="mn-label">Dias e turnos</legend>
            {opcoesHorario.length === 0 ? (
              <p className="mn-form-hint">
                Defina o horário de funcionamento para escolher os turnos.
              </p>
            ) : null}
            {opcoesHorario.map((o) => (
              <label key={o.chave} className="mn-checkbox">
                <input
                  type="checkbox"
                  checked={horarios.includes(o.chave)}
                  onChange={() =>
                    setHorarios((h) =>
                      h.includes(o.chave) ? h.filter((x) => x !== o.chave) : [...h, o.chave],
                    )
                  }
                />
                <span>{o.rotulo}</span>
              </label>
            ))}
          </fieldset>
          <div className="mn-form-actions">
            <button type="submit" className="mn-btn mn-btn-primary">
              Criar ação
            </button>
          </div>
        </form>
      </section>
    </>
  );
}
