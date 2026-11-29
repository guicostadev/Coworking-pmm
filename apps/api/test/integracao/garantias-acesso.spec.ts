import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { CanalEmail } from '../../src/comum/notificacoes/canal-email.js';
import { iniciarAmbiente, type Ambiente } from '../suporte/ambiente.js';
import {
  aprovar,
  criarDocumentos,
  criarEdital,
  criarEquipe,
  criarPessoa,
  emitir,
  fixarHoje,
  HOJE,
  indicar,
  soltarHoje,
  ultimoCodigoEnviado,
} from '../suporte/us3.js';

describe('garantias de quem pode entrar (US3, FR-011, FR-021, FR-022, SC-004, SC-006)', () => {
  let amb: Ambiente;
  beforeAll(async () => {
    fixarHoje();
    amb = await iniciarAmbiente();
  });
  afterAll(async () => {
    soltarHoje();
    await amb.fechar();
  });
  beforeEach(async () => {
    await amb.limpar();
    amb.app.get(CanalEmail).enviadas.length = 0;
  });

  type Equipe = Awaited<ReturnType<typeof criarEquipe>>;

  /** Aceite eletrônico pelo fluxo real do terminal (código por e-mail). */
  async function aceiteTerminal(equipe: Equipe, indicacaoId: string, menor = false) {
    const base = `/api/v1/indicacoes/${indicacaoId}/aceite-terminal`;
    const inicio = await equipe.carla.post(`${base}/inicio`).expect(200);
    const codigo = await ultimoCodigoEnviado(amb);
    await equipe.carla
      .post(`${base}/confirmacao`)
      .send({
        codigo,
        textoHash: inicio.body.textoHash,
        ...(menor ? { responsavelLegalConfirmou: true } : {}),
      })
      .expect(201);
  }

  /** Aceite via SEI; com `decidir`, o gestor aprova (senão fica aguardando). */
  async function aceiteSei(equipe: Equipe, indicacaoId: string, decidir: boolean) {
    const r = await equipe.carla
      .post(`/api/v1/indicacoes/${indicacaoId}/aceite-sei`)
      .send({ processoSei: '2026.0001/000001-0' })
      .expect(201);
    if (decidir) {
      await equipe.rafael
        .post(`/api/v1/aceites/${r.body.id}/decisao`)
        .send({ decisao: 'APROVAR' })
        .expect(200);
    }
  }

  /** Sete pessoas em estados diferentes; só P1, P2 e P6 podem entrar. */
  async function populacao() {
    const equipe = await criarEquipe(amb);
    await criarDocumentos(equipe.ana);
    const edital = await criarEdital(equipe.ana, { vagas: 10, edital: { aceitaMenores: true } });
    const ano = Number(HOJE.slice(0, 4));
    const nova = async (n: number, extra: Record<string, string> = {}) => {
      const pessoaId = await criarPessoa(amb, equipe.carla, n, extra);
      const a = await emitir(equipe.carla, { pessoaId }, edital);
      const indicacao = await indicar(equipe.carla, a.id, pessoaId);
      return { n, pessoaId, indicacaoId: indicacao.id };
    };
    const p1 = await nova(1);
    const p2 = await nova(2);
    const p3 = await nova(3);
    const p4 = await nova(4);
    const p5 = await nova(5);
    const p6 = await nova(6, { nascimento: `${ano - 15}-01-01` });
    const p7 = await nova(7);
    const p = [p1, p2, p3, p4, p5, p6, p7];
    for (const x of [p1, p2, p3, p5, p6, p7])
      await aprovar(equipe.rafael, x.indicacaoId).expect(200);
    await aceiteTerminal(equipe, p1.indicacaoId);
    await aceiteSei(equipe, p2.indicacaoId, true);
    await aceiteSei(equipe, p5.indicacaoId, false);
    await aceiteTerminal(equipe, p6.indicacaoId, true);
    await aceiteTerminal(equipe, p7.indicacaoId);
    await amb.prisma.indicacao.update({
      where: { id: p7.indicacaoId },
      data: { retiradaEm: new Date(HOJE) },
    });
    return { equipe, p, liberadas: [p1, p2, p6] };
  }

  it('só pode entrar quem tem indicação aprovada pelo Autorizador e aceite válido com versão e data', async () => {
    const { equipe, p, liberadas } = await populacao();

    const lista = await equipe.bruno
      .get('/api/v1/pessoas')
      .query({ acesso: 'LIBERADO' })
      .expect(200);
    const ids = lista.body.itens.map((i: { id: string }) => i.id).sort();
    expect(ids).toEqual(liberadas.map((x) => x.pessoaId).sort());

    for (const { pessoaId } of liberadas) {
      const o = await amb.prisma.ocupacaoVigente.findUniqueOrThrow({
        where: { pessoaId },
        include: { indicacao: true },
      });
      expect(o.indicacao.situacaoBase).toBe('APROVADA');
      expect(o.indicacao.decididaPor).toBeTruthy();
      expect(o.indicacao.decididaEm).toBeInstanceOf(Date);

      const validos = await amb.prisma.aceite.findMany({
        where: { indicacaoId: o.indicacaoId, situacao: 'VALIDO' },
      });
      expect(validos.length).toBeGreaterThan(0);
      for (const a of validos) {
        expect(a.regimentoId).toBeTruthy();
        expect(a.termoId).toBeTruthy();
        expect(a.criadoEm).toBeInstanceOf(Date);
        if (a.forma === 'SEI') {
          expect(a.processoSei).toBeTruthy();
          expect(a.decididoPor).toBeTruthy();
        }
      }
    }

    // Quem não está na lista de liberadas continua sem acesso, qualquer que seja o motivo.
    for (const x of p.filter((y) => !liberadas.includes(y))) {
      const s = await equipe.bruno.get(`/api/v1/pessoas/${x.pessoaId}/situacao`).expect(200);
      expect(s.body.liberado).toBe(false);
    }
  });

  it('nenhum menor liberado sem termo do responsável e sem a confirmação dele no aceite', async () => {
    const { equipe, p } = await populacao();
    const menor = p[5]!;
    const s = await equipe.bruno.get(`/api/v1/pessoas/${menor.pessoaId}/situacao`).expect(200);
    expect(s.body.liberado).toBe(true);

    const todos = await amb.prisma.pessoa.findMany();
    const liberados = (
      await equipe.bruno.get('/api/v1/pessoas').query({ acesso: 'LIBERADO' }).expect(200)
    ).body.itens.map((i: { id: string }) => i.id) as string[];
    let menoresLiberados = 0;
    for (const pessoa of todos.filter((x) => liberados.includes(x.id))) {
      if (pessoa.eMenorAte.toISOString().slice(0, 10) <= HOJE) continue;
      menoresLiberados++;
      expect(pessoa.situacaoCadastro).toBe('COMPLETO');
      const aceite = await amb.prisma.aceite.findFirstOrThrow({
        where: { indicacao: { pessoaId: pessoa.id }, situacao: 'VALIDO' },
      });
      expect(aceite.responsavelLegalAceite).toBe(true);
    }
    expect(menoresLiberados).toBe(1);

    // Menor sem o termo do responsável nem chega a ser indicado, logo nunca é liberado.
    const { cadastrarPessoa, pessoaValida } = await import('../suporte/us2.js');
    const ano = Number(HOJE.slice(0, 4));
    const sem = await cadastrarPessoa(
      equipe.carla,
      pessoaValida(30, { nascimento: `${ano - 15}-01-01` }),
    ).expect(201);
    expect(sem.body.situacaoCadastro).toBe('AGUARDANDO_TERMO_RESPONSAVEL');
    const edital = await amb.prisma.edital.findFirstOrThrow();
    const modalidade = await amb.prisma.modalidade.findFirstOrThrow();
    const a = await emitir(
      equipe.carla,
      { pessoaId: p[0]!.pessoaId },
      { editalId: edital.id, modalidadeId: modalidade.id },
    ).catch(() => null);
    if (a) {
      const r = await equipe.carla
        .post(`/api/v1/autorizacoes/${a.id}/indicacoes`)
        .send({ pessoaId: sem.body.id });
      expect(r.status).toBeGreaterThanOrEqual(400);
    }
    const s2 = await equipe.bruno.get(`/api/v1/pessoas/${sem.body.id}/situacao`).expect(200);
    expect(s2.body.liberado).toBe(false);
  });
});
