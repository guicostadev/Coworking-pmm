import type { Ambiente } from './ambiente.js';
import { aprovar, criarPessoa, darAceite, indicar, vincular, type Agente } from './us3.js';

/** Outra modalidade no mesmo edital (a primeira vem de `criarEdital`). */
export async function criarModalidade(
  ana: Agente,
  editalId: string,
  opcoes: { nome?: string; vagas?: number; turnos?: string[]; frequencia?: number } = {},
) {
  const r = await ana
    .post(`/api/v1/editais/${editalId}/modalidades`)
    .send({
      nome: opcoes.nome ?? 'Residente 5x',
      frequenciaMinDias: opcoes.frequencia ?? 5,
      cargaHorariaSemanalMin: 1200,
      turnos: opcoes.turnos ?? ['Manhã'],
      vagas: opcoes.vagas ?? 5,
    })
    .expect(201);
  return r.body.id as string;
}

/**
 * Pessoa criada, (vinculada à organização titular quando houver), indicada, aprovada pelo
 * Autorizador e com aceite válido: acesso liberado dentro da vigência.
 */
export async function pessoaLiberada(
  amb: Ambiente,
  equipe: { carla: Agente; rafael: Agente },
  docs: { regimentoId: string; termoId: string },
  autorizacaoId: string,
  n: number,
  organizacaoId?: string,
) {
  const pessoaId = await criarPessoa(amb, equipe.carla, n);
  if (organizacaoId) await vincular(equipe.carla, organizacaoId, pessoaId);
  const indicacao = await indicar(equipe.carla, autorizacaoId, pessoaId);
  await aprovar(equipe.rafael, indicacao.id).expect(200);
  await darAceite(amb, indicacao.id, docs);
  return { pessoaId, indicacaoId: indicacao.id };
}

/** Situação de acesso da pessoa hoje (consulta da recepção). */
export async function situacaoDe(bruno: Agente, pessoaId: string) {
  return (await bruno.get(`/api/v1/pessoas/${pessoaId}/situacao`).expect(200)).body as {
    liberado: boolean;
    situacao: string;
    autorizacaoId: string | null;
    modalidade: { id: string; nome: string } | null;
    turnos: string[];
    vigencia: { inicio: string; fim: string } | null;
  };
}
