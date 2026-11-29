import type { Ambiente } from './ambiente.js';
import {
  aprovar,
  criarDocumentos,
  criarEdital,
  criarEquipe,
  criarOrganizacao,
  criarPessoa,
  emitir,
  HOJE,
  indicar,
  vincular,
  type Agente,
} from './us3.js';
import { pessoaLiberada } from './us4.js';

export const SEI = '00000.000123/2026-11';

/** Corpo válido de decisão sobre uma pessoa (advertência por padrão). */
export const decisaoValida = (extra: Record<string, unknown> = {}) => ({
  tipo: 'ADVERTENCIA',
  processoSei: SEI,
  autoridade: 'Secretário de Inovação',
  dataDecisao: HOJE,
  fundamentacao: 'Descumprimento do art. 24, I, do Decreto 1846/2026.',
  ...extra,
});

/** Edital de poucas vagas, organização titular e a pessoa 1 com acesso liberado. */
export async function cenarioDecisoes(
  amb: Ambiente,
  opcoes: { vagas?: number; fim?: string } = {},
) {
  const eq = await criarEquipe(amb);
  const docs = await criarDocumentos(eq.ana);
  const vagas = opcoes.vagas ?? 3;
  const edital = await criarEdital(eq.ana, { vagas, vagasTotal: vagas });
  const organizacaoId = await criarOrganizacao(eq.carla);
  const a = await emitir(eq.carla, { organizacaoId }, edital, { fim: opcoes.fim ?? '2026-06-30' });
  const p1 = await pessoaLiberada(amb, eq, docs, a.id, 1, organizacaoId);
  return { eq, docs, edital, organizacaoId, a, ...p1 };
}
export type CenarioDecisoes = Awaited<ReturnType<typeof cenarioDecisoes>>;

/** Registra uma decisão como Ana (administradora) e devolve a resposta. */
export const decidir = (ana: Agente, corpo: Record<string, unknown>) =>
  ana.post('/api/v1/decisoes').send(corpo);

/** Indica, aprova e dá aceite a mais uma pessoa na mesma autorização (usa vaga). */
export async function liberarOutra(amb: Ambiente, c: CenarioDecisoes, n: number) {
  const pessoaId = await criarPessoa(amb, c.eq.carla, n);
  await vincular(c.eq.carla, c.organizacaoId, pessoaId);
  const ind = await indicar(c.eq.carla, c.a.id, pessoaId);
  return {
    pessoaId,
    indicacaoId: ind.id,
    aprovada: await aprovar(c.eq.rafael, ind.id),
    docs: c.docs,
  };
}
