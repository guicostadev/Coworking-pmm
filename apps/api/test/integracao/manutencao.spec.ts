import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { novoId } from '../../src/comum/ids.js';
import { CanalEmail } from '../../src/comum/notificacoes/canal-email.js';
import { ManutencaoRepository } from '../../src/modulos/manutencao/manutencao.repository.js';
import { ManutencaoService } from '../../src/modulos/manutencao/manutencao.service.js';
import { iniciarAmbiente, type Ambiente } from '../suporte/ambiente.js';
import {
  aprovar,
  criarEdital,
  criarEquipe,
  criarOrganizacao,
  criarPessoa,
  emitir,
  fixarHoje,
  HOJE,
  indicar,
  soltarHoje,
  vincular,
} from '../suporte/us3.js';

describe('rotinas do worker (US3, FR-018, FR-019, FR-020, FR-023)', () => {
  let amb: Ambiente;
  let manutencao: ManutencaoService;
  beforeAll(async () => {
    fixarHoje();
    amb = await iniciarAmbiente();
    manutencao = new ManutencaoService(
      new ManutencaoRepository(amb.prisma),
      amb.app.get(CanalEmail),
    );
  });
  afterAll(async () => {
    soltarHoje();
    await amb.fechar();
  });
  beforeEach(async () => {
    await amb.limpar();
  });

  /** Organização com uma autorização e três pessoas aprovadas (ocupando vaga). */
  async function cenario() {
    const equipe = await criarEquipe(amb);
    const edital = await criarEdital(equipe.ana);
    const organizacaoId = await criarOrganizacao(equipe.carla);
    const autorizacao = await emitir(equipe.carla, { organizacaoId }, edital);
    const pessoas: string[] = [];
    const indicacoes: string[] = [];
    for (const n of [1, 2, 3]) {
      const p = await criarPessoa(amb, equipe.carla, n);
      await vincular(equipe.carla, organizacaoId, p);
      const i = await indicar(equipe.carla, autorizacao.id, p);
      await aprovar(equipe.rafael, i.id).expect(200);
      pessoas.push(p);
      indicacoes.push(i.id);
    }
    return { ...equipe, edital, organizacaoId, autorizacao, pessoas, indicacoes };
  }
  const ocupacoes = () => amb.prisma.ocupacaoVigente.count();
  const ocupando = (id: string) =>
    amb.prisma.indicacao.findUniqueOrThrow({ where: { id } }).then((i) => i.ocupaVaga);

  it('não mexe em nada enquanto as autorizações estão vigentes', async () => {
    const c = await cenario();
    const r = await manutencao.liberarOcupacoesVencidas(HOJE);
    expect(r).toEqual({ ocupacoes: 0, indicacoes: 0 });
    expect(await ocupacoes()).toBe(3);
    for (const i of c.indicacoes) expect(await ocupando(i)).toBe(true);
  });

  it('libera as ocupações e zera a vaga quando a autorização terminou', async () => {
    const c = await cenario();
    await amb.prisma.autorizacao.update({
      where: { id: c.autorizacao.id },
      data: { fim: new Date('2026-03-09') },
    });
    const r = await manutencao.liberarOcupacoesVencidas(HOJE);
    expect(r).toEqual({ ocupacoes: 3, indicacoes: 3 });
    expect(await ocupacoes()).toBe(0);
    for (const i of c.indicacoes) expect(await ocupando(i)).toBe(false);
    // A pessoa continua com a indicação aprovada no histórico.
    const i = await amb.prisma.indicacao.findUniqueOrThrow({ where: { id: c.indicacoes[0]! } });
    expect(i.situacaoBase).toBe('APROVADA');
  });

  it('libera só a indicação retirada, e só a partir da data da retirada', async () => {
    const c = await cenario();
    await amb.prisma.indicacao.update({
      where: { id: c.indicacoes[0]! },
      data: { retiradaEm: new Date(HOJE) },
    });
    await amb.prisma.indicacao.update({
      where: { id: c.indicacoes[1]! },
      data: { retiradaEm: new Date('2026-03-11') },
    });
    const r = await manutencao.liberarOcupacoesVencidas(HOJE);
    expect(r).toEqual({ ocupacoes: 1, indicacoes: 1 });
    expect(await ocupando(c.indicacoes[0]!)).toBe(false);
    expect(await ocupando(c.indicacoes[1]!)).toBe(true);
    expect(await ocupando(c.indicacoes[2]!)).toBe(true);
    expect(await ocupacoes()).toBe(2);
  });

  it('libera quando a autorização foi encerrada até hoje, não quando o encerramento é futuro', async () => {
    const c = await cenario();
    await amb.prisma.autorizacao.update({
      where: { id: c.autorizacao.id },
      data: { encerradaEm: new Date('2026-03-11'), motivoEncerramento: 'teste' },
    });
    expect(await manutencao.liberarOcupacoesVencidas(HOJE)).toEqual({
      ocupacoes: 0,
      indicacoes: 0,
    });
    await amb.prisma.autorizacao.update({
      where: { id: c.autorizacao.id },
      data: { encerradaEm: new Date(HOJE) },
    });
    expect(await manutencao.liberarOcupacoesVencidas(HOJE)).toEqual({
      ocupacoes: 3,
      indicacoes: 3,
    });
  });

  it('preserva a ocupação transferida para a indicação da renovação (FR-023)', async () => {
    const c = await cenario();
    const nova = await emitir(c.carla, { organizacaoId: c.organizacaoId }, c.edital);
    const antiga = await amb.prisma.indicacao.findUniqueOrThrow({
      where: { id: c.indicacoes[0]! },
    });
    const renovada = await amb.prisma.indicacao.create({
      data: { ...antiga, id: novoId(), autorizacaoId: nova.id },
    });
    await amb.prisma.ocupacaoVigente.update({
      where: { pessoaId: c.pessoas[0]! },
      data: { indicacaoId: renovada.id },
    });
    await amb.prisma.autorizacao.update({
      where: { id: c.autorizacao.id },
      data: { fim: new Date('2026-03-09') },
    });
    const r = await manutencao.liberarOcupacoesVencidas(HOJE);
    expect(r).toEqual({ ocupacoes: 2, indicacoes: 3 });
    const o = await amb.prisma.ocupacaoVigente.findUniqueOrThrow({
      where: { pessoaId: c.pessoas[0]! },
    });
    expect(o.indicacaoId).toBe(renovada.id);
    expect(await ocupando(renovada.id)).toBe(true);
  });

  it('é idempotente: a segunda execução não encontra mais nada', async () => {
    const c = await cenario();
    await amb.prisma.autorizacao.update({
      where: { id: c.autorizacao.id },
      data: { fim: new Date('2026-03-09') },
    });
    await manutencao.liberarOcupacoesVencidas(HOJE);
    expect(await manutencao.liberarOcupacoesVencidas(HOJE)).toEqual({
      ocupacoes: 0,
      indicacoes: 0,
    });
  });

  it('apaga só os códigos de confirmação expirados', async () => {
    const agora = new Date('2026-03-10T12:00:00Z');
    const codigo = (expiraEm: string) => ({
      id: novoId(),
      emailDestino: 'a@exemplo.gov.br',
      finalidade: 'ACEITE_TERMINAL' as const,
      codigoHash: 'x'.repeat(64),
      expiraEm: new Date(expiraEm),
    });
    const vencido = codigo('2026-03-10T11:59:59Z');
    const usadoVencido = {
      ...codigo('2026-03-09T00:00:00Z'),
      usadoEm: new Date('2026-03-08T00:00:00Z'),
    };
    const valido = codigo('2026-03-10T12:05:00Z');
    await amb.prisma.codigoConfirmacao.createMany({ data: [vencido, usadoVencido, valido] });
    expect(await manutencao.limparCodigosExpirados(agora)).toBe(2);
    const restantes = await amb.prisma.codigoConfirmacao.findMany();
    expect(restantes.map((r) => r.id)).toEqual([valido.id]);
    expect(await manutencao.limparCodigosExpirados(agora)).toBe(0);
  });
});
