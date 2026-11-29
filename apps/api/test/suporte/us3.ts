import type { Ambiente } from './ambiente.js';
import { definirFuncionamento, editalValido } from './us1.js';
import { cadastrarPessoa, organizacaoValida, pessoaValida } from './us2.js';

export type Agente = Awaited<ReturnType<Ambiente['entrar']>>;

/** Data simulada nos testes da US3: terça-feira, dentro da vigência do edital de teste. */
export const HOJE = '2026-03-10';

export function fixarHoje(data = HOJE) {
  process.env.APP_HOJE = data;
}
export function soltarHoje() {
  delete process.env.APP_HOJE;
}

/** Servidores padrão: Ana (Administrador), Carla (Atendimento), Rafael (Autorizador), Bruno (Recepção). */
export async function criarEquipe(amb: Ambiente) {
  await amb.semearPerfis();
  await amb.criarServidor({ usuario: 'ana', perfis: ['Administrador'] });
  await amb.criarServidor({ usuario: 'carla', perfis: ['Atendimento'] });
  await amb.criarServidor({ usuario: 'rafael', perfis: ['Autorizador'] });
  await amb.criarServidor({ usuario: 'bruno', perfis: ['Recepção'] });
  return {
    ana: await amb.entrar('ana'),
    carla: await amb.entrar('carla'),
    rafael: await amb.entrar('rafael'),
    bruno: await amb.entrar('bruno'),
  };
}

/** Regimento e Termo vigentes (versão 1, desde 2026-01-01). */
export async function criarDocumentos(ana: Agente) {
  const ids: Record<string, string> = {};
  for (const tipo of ['REGIMENTO', 'TERMO_AUTORIZACAO']) {
    const r = await ana
      .post('/api/v1/documentos-normativos')
      .send({
        tipo,
        identificacao: `${tipo} de teste`,
        versao: '1',
        vigenteDesde: '2026-01-01',
        texto: `Texto ${tipo}`,
      })
      .expect(201);
    ids[tipo] = r.body.id;
  }
  return { regimentoId: ids.REGIMENTO!, termoId: ids.TERMO_AUTORIZACAO! };
}

/** Programa, edital e uma modalidade "Residente 3x". */
export async function criarEdital(
  ana: Agente,
  opcoes: {
    vagasTotal?: number;
    vagas?: number;
    numero?: string;
    edital?: Record<string, unknown>;
  } = {},
) {
  await definirFuncionamento(ana, { tolerarExistente: true });
  const programa = await ana
    .post('/api/v1/programas')
    .send({ nome: `Impulso ${opcoes.numero ?? '01'}` })
    .expect(201);
  const edital = await ana
    .post('/api/v1/editais')
    .send({
      ...editalValido(programa.body.id),
      numero: opcoes.numero ?? '01',
      vagasTotal: opcoes.vagasTotal ?? 10,
      ...opcoes.edital,
    })
    .expect(201);
  const modalidade = await ana
    .post(`/api/v1/editais/${edital.body.id}/modalidades`)
    .send({
      nome: 'Residente 3x',
      frequenciaMinDias: 3,
      cargaHorariaSemanalMin: 1200,
      turnos: ['Manhã', 'Tarde'],
      vagas: opcoes.vagas ?? 5,
    })
    .expect(201);
  return { editalId: edital.body.id as string, modalidadeId: modalidade.body.id as string };
}

export async function criarPessoa(
  amb: Ambiente,
  carla: Agente,
  n: number,
  extra: Record<string, string> = {},
) {
  const r = await cadastrarPessoa(
    carla,
    pessoaValida(n, { nomeCompleto: `Pessoa ${n}`, ...extra }),
  ).expect(201);
  if (r.body.situacaoCadastro !== 'COMPLETO') {
    // Atalho de teste: o fluxo do termo do responsável já é coberto em menores.spec.ts.
    await amb.prisma.pessoa.update({
      where: { id: r.body.id },
      data: { situacaoCadastro: 'COMPLETO' },
    });
  }
  return r.body.id as string;
}

export async function criarOrganizacao(carla: Agente, extra: Record<string, unknown> = {}) {
  return (await carla.post('/api/v1/organizacoes').send(organizacaoValida(extra)).expect(201)).body
    .id as string;
}

export async function vincular(
  carla: Agente,
  organizacaoId: string,
  pessoaId: string,
  papel = 'INTEGRANTE',
) {
  return (
    await carla
      .post(`/api/v1/organizacoes/${organizacaoId}/vinculos`)
      .send({ pessoaId, papel, data: '2026-01-05' })
      .expect(201)
  ).body.id as string;
}

/** Emite autorização de modalidade; titular pessoa ou organização. */
export async function emitir(
  carla: Agente,
  titular: { pessoaId: string } | { organizacaoId: string },
  vinculo: { editalId: string; modalidadeId: string } | { acaoId: string },
  extra: Record<string, unknown> = {},
) {
  return (
    await carla
      .post('/api/v1/autorizacoes')
      .send({ titular, vinculo, ...extra })
      .expect(201)
  ).body as {
    id: string;
    inicio: string;
    fim: string;
  };
}

export async function indicar(carla: Agente, autorizacaoId: string, pessoaId: string) {
  return (
    await carla
      .post(`/api/v1/autorizacoes/${autorizacaoId}/indicacoes`)
      .send({ pessoaId })
      .expect(201)
  ).body as { id: string };
}

export function aprovar(rafael: Agente, indicacaoId: string) {
  return rafael.post(`/api/v1/indicacoes/${indicacaoId}/decisao`).send({ decisao: 'APROVAR' });
}

/** Aceite eletrônico válido das versões vigentes, gravado direto (o fluxo do terminal é da fatia B). */
export async function darAceite(
  amb: Ambiente,
  indicacaoId: string,
  docs: { regimentoId: string; termoId: string },
) {
  const { novoId } = await import('../../src/comum/ids.js');
  await amb.prisma.aceite.create({
    data: {
      id: novoId(),
      indicacaoId,
      regimentoId: docs.regimentoId,
      termoId: docs.termoId,
      forma: 'ELETRONICO_TERMINAL',
      situacao: 'VALIDO',
    },
  });
}

/** Cenário-base do aceite: Regimento e Termo vigentes, edital, organização e uma pessoa aprovada. */
export async function cenarioAceite(amb: Ambiente, opcoes: { menor?: boolean } = {}) {
  const equipe = await criarEquipe(amb);
  const docs = await criarDocumentos(equipe.ana);
  const edital = await criarEdital(
    equipe.ana,
    opcoes.menor ? { edital: { aceitaMenores: true } } : {},
  );
  const ano = Number(HOJE.slice(0, 4));
  const pessoa = await criarPessoa(
    amb,
    equipe.carla,
    1,
    opcoes.menor ? { nascimento: `${ano - 15}-01-01` } : {},
  );
  const autorizacao = await emitir(equipe.carla, { pessoaId: pessoa }, edital);
  const indicacao = await indicar(equipe.carla, autorizacao.id, pessoa);
  return { ...equipe, docs, edital, pessoa, autorizacao, indicacao };
}

/** Lê o código de 6 dígitos da última mensagem enviada (canal de e-mail em memória dos testes). */
export async function ultimoCodigoEnviado(amb: Ambiente): Promise<string> {
  const { CanalEmail } = await import('../../src/comum/notificacoes/canal-email.js');
  const enviadas = amb.app.get(CanalEmail).enviadas;
  const m = enviadas[enviadas.length - 1]?.texto.match(/\b(\d{6})\b/);
  if (!m) throw new Error('Nenhum código no último e-mail enviado');
  return m[1]!;
}
