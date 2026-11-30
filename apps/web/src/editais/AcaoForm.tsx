'use client';

import { acaoSchema } from '@coworking/contratos';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { mensagemDeErro } from '../api-cliente';
import { DIAS_DA_SEMANA, funcionamentoEm } from '../api-cliente/coworking';
import {
  alterarAcao,
  criarAcao,
  listarInstituicoes,
  listarProgramas,
  type Acao,
} from '../api-cliente/editais';
import { Alerta } from '../ui/Alerta';
import { guardarAviso } from '../ui/aviso';
import { Campo } from '../ui/Campo';
import { BarraDoFormulario } from '../ui/PaginaDeFormulario';
import { Selecao } from '../ui/Selecao';
import { useCarregar } from '../ui/useCarregar';

export const LISTA_DE_ACOES = '/editais/acoes';

/** Formulário de ação de instituição, usado nas telas de cadastro e de edição. */
export function AcaoForm({ inicial }: { inicial?: Acao }) {
  const router = useRouter();
  const instituicoes = useCarregar(listarInstituicoes);
  const programas = useCarregar(listarProgramas);
  const funcionamento = useCarregar(() => funcionamentoEm());
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const [nome, setNome] = useState(inicial?.nome ?? '');
  const [organizacaoId, setOrganizacaoId] = useState(inicial?.organizacaoId ?? '');
  const [programaId, setProgramaId] = useState(inicial?.programaId ?? '');
  const [inicio, setInicio] = useState(inicial?.periodoInicio ?? '');
  const [fim, setFim] = useState(inicial?.periodoFim ?? '');
  const [vagas, setVagas] = useState(String(inicial?.vagas ?? ''));
  const [horarios, setHorarios] = useState<string[]>(
    inicial?.horarios.map((h) => `${h.diaSemana}|${h.turno}`) ?? [],
  ); // "dia|turno"

  const opcoesHorario = (funcionamento.dados?.turnos ?? []).map((t) => ({
    chave: `${t.diaSemana}|${t.nome}`,
    rotulo: `${DIAS_DA_SEMANA[t.diaSemana]} — ${t.nome} (${t.inicio}–${t.fim})`,
  }));

  async function enviar(e: FormEvent) {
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
    setEnviando(true);
    try {
      if (inicial) await alterarAcao(inicial.id, parsed.data);
      else await criarAcao(parsed.data);
      guardarAviso(inicial ? 'Ação salva.' : 'Ação cadastrada.');
      router.push(LISTA_DE_ACOES);
    } catch (e2) {
      setErro(mensagemDeErro(e2));
      setEnviando(false);
    }
  }

  const mensagem = erro ?? instituicoes.erro ?? programas.erro ?? funcionamento.erro;
  return (
    <>
      {mensagem ? <Alerta>{mensagem}</Alerta> : null}
      <form className="mn-card mn-form" onSubmit={enviar} aria-label="Dados da ação">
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
        <BarraDoFormulario
          voltarHref={LISTA_DE_ACOES}
          rotuloSalvar={inicial ? 'Salvar ação' : 'Cadastrar ação'}
          enviando={enviando}
        />
      </form>
    </>
  );
}
