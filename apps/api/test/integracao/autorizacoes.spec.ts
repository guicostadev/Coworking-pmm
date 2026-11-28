import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { iniciarAmbiente, type Ambiente } from '../suporte/ambiente.js';
import { editalValido } from '../suporte/us1.js';
import {
  aprovar,
  criarEdital,
  criarEquipe,
  criarOrganizacao,
  criarPessoa,
  emitir,
  fixarHoje,
  indicar,
  soltarHoje,
  vincular,
} from '../suporte/us3.js';

describe('autorização, indicação e decisão (US3, FR-016 a FR-019)', () => {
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
  });

  it('emite autorização para a pessoa titular com vigência padrão do edital (US3-c1)', async () => {
    const { ana, carla } = await criarEquipe(amb);
    const { editalId, modalidadeId } = await criarEdital(ana);
    const pessoa = await criarPessoa(amb, carla, 1);
    const a = await emitir(carla, { pessoaId: pessoa }, { editalId, modalidadeId });
    // Edital de teste: 6 meses a partir de hoje (2026-03-10).
    expect(a).toMatchObject({ inicio: '2026-03-10', fim: '2026-09-09' });
    const reg = await amb.prisma.registroAuditoria.findFirstOrThrow({
      where: { acao: 'autorizacao.emitir' },
    });
    expect(reg.entidadeId).toBe(a.id);
  });

  it('indica, o Autorizador aprova e a indicação passa a ocupar vaga (US3-c1)', async () => {
    const { ana, carla, rafael } = await criarEquipe(amb);
    const { editalId, modalidadeId } = await criarEdital(ana);
    const pessoa = await criarPessoa(amb, carla, 1);
    const a = await emitir(carla, { pessoaId: pessoa }, { editalId, modalidadeId });
    const i = await indicar(carla, a.id, pessoa);
    const r = await aprovar(rafael, i.id).expect(200);
    expect(r.body).toMatchObject({ situacaoBase: 'APROVADA', ocupaVaga: true });
    const ocupacao = await amb.prisma.ocupacaoVigente.findUnique({ where: { pessoaId: pessoa } });
    expect(ocupacao?.indicacaoId).toBe(i.id);
    expect(await amb.prisma.registroAuditoria.count({ where: { acao: 'indicacao.aprovar' } })).toBe(
      1,
    );
  });

  it('recusa exige motivo; recusada não ocupa vaga (US3-c2)', async () => {
    const { ana, carla, rafael } = await criarEquipe(amb);
    const { editalId, modalidadeId } = await criarEdital(ana);
    const pessoa = await criarPessoa(amb, carla, 1);
    const a = await emitir(carla, { pessoaId: pessoa }, { editalId, modalidadeId });
    const i = await indicar(carla, a.id, pessoa);
    const sem = await rafael
      .post(`/api/v1/indicacoes/${i.id}/decisao`)
      .send({ decisao: 'RECUSAR' })
      .expect(400);
    expect(sem.body.erro.codigo).toBe('ENTRADA_INVALIDA');
    const r = await rafael
      .post(`/api/v1/indicacoes/${i.id}/decisao`)
      .send({ decisao: 'RECUSAR', motivo: 'Documentação incompleta' })
      .expect(200);
    expect(r.body).toMatchObject({
      situacaoBase: 'RECUSADA',
      motivoRecusa: 'Documentação incompleta',
      ocupaVaga: false,
    });
    expect(await amb.prisma.ocupacaoVigente.count()).toBe(0);
    const outra = await aprovar(rafael, i.id).expect(409);
    expect(outra.body.erro.codigo).toBe('INDICACAO_JA_DECIDIDA');
  });

  it('cada perfil só faz o que pode: Atendimento não aprova e Autorizador não emite', async () => {
    const { ana, carla, rafael } = await criarEquipe(amb);
    const { editalId, modalidadeId } = await criarEdital(ana);
    const pessoa = await criarPessoa(amb, carla, 1);
    const a = await emitir(carla, { pessoaId: pessoa }, { editalId, modalidadeId });
    const i = await indicar(carla, a.id, pessoa);
    await carla.post(`/api/v1/indicacoes/${i.id}/decisao`).send({ decisao: 'APROVAR' }).expect(403);
    await rafael
      .post('/api/v1/autorizacoes')
      .send({ titular: { pessoaId: pessoa }, vinculo: { editalId, modalidadeId } })
      .expect(403);
  });

  it('recusa edital encerrado e modalidade de outro edital', async () => {
    const { ana, carla } = await criarEquipe(amb);
    const velho = await criarEdital(ana, {
      numero: '00',
      edital: { vigenciaInicio: '2025-01-01', vigenciaFim: '2026-03-01' },
    });
    const atual = await criarEdital(ana, { numero: '02' });
    const pessoa = await criarPessoa(amb, carla, 1);
    const encerrado = await carla
      .post('/api/v1/autorizacoes')
      .send({ titular: { pessoaId: pessoa }, vinculo: velho })
      .expect(422);
    expect(encerrado.body.erro.codigo).toBe('EDITAL_ENCERRADO');
    const outro = await carla
      .post('/api/v1/autorizacoes')
      .send({
        titular: { pessoaId: pessoa },
        vinculo: { editalId: atual.editalId, modalidadeId: velho.modalidadeId },
      })
      .expect(422);
    expect(outro.body.erro.codigo).toBe('MODALIDADE_DE_OUTRO_EDITAL');
  });

  it('exige titular único e vínculo completo (400)', async () => {
    const { ana, carla } = await criarEquipe(amb);
    const { editalId, modalidadeId } = await criarEdital(ana);
    const pessoa = await criarPessoa(amb, carla, 1);
    await carla
      .post('/api/v1/autorizacoes')
      .send({ titular: {}, vinculo: { editalId, modalidadeId } })
      .expect(400);
    await carla
      .post('/api/v1/autorizacoes')
      .send({ titular: { pessoaId: pessoa }, vinculo: { editalId } })
      .expect(400);
  });

  describe('regras de indicação (FR-006, FR-011, FR-017)', () => {
    it('menor aguardando termo não pode ser indicado', async () => {
      const { ana, carla } = await criarEquipe(amb);
      const { editalId, modalidadeId } = await criarEdital(ana, {
        edital: { aceitaMenores: true },
      });
      const menor = (await import('../suporte/us2.js')).cadastrarPessoa(
        carla,
        (await import('../suporte/us2.js')).pessoaValida(7, { nascimento: '2010-05-10' }),
      );
      const m = await menor.expect(201);
      const a = await emitir(carla, { pessoaId: m.body.id }, { editalId, modalidadeId });
      const r = await carla
        .post(`/api/v1/autorizacoes/${a.id}/indicacoes`)
        .send({ pessoaId: m.body.id })
        .expect(422);
      expect(r.body.erro.codigo).toBe('PESSOA_AGUARDA_TERMO_RESPONSAVEL');
    });

    it('edital que não aceita menores recusa quem tem menos de 18 anos', async () => {
      const { ana, carla } = await criarEquipe(amb);
      const { editalId, modalidadeId } = await criarEdital(ana);
      const menor = await criarPessoa(amb, carla, 8, { nascimento: '2010-05-10' });
      const a = await emitir(carla, { pessoaId: menor }, { editalId, modalidadeId });
      const r = await carla
        .post(`/api/v1/autorizacoes/${a.id}/indicacoes`)
        .send({ pessoaId: menor })
        .expect(422);
      expect(r.body.erro.codigo).toBe('MENOR_NAO_ACEITO_NO_EDITAL');
    });

    it('respeita a idade mínima do edital', async () => {
      const { ana, carla } = await criarEquipe(amb);
      const { editalId, modalidadeId } = await criarEdital(ana, {
        edital: { aceitaMenores: true, idadeMinima: 16 },
      });
      const novo = await criarPessoa(amb, carla, 9, { nascimento: '2011-05-10' });
      const a = await emitir(carla, { pessoaId: novo }, { editalId, modalidadeId });
      const r = await carla
        .post(`/api/v1/autorizacoes/${a.id}/indicacoes`)
        .send({ pessoaId: novo })
        .expect(422);
      expect(r.body.erro.codigo).toBe('IDADE_ABAIXO_DO_MINIMO');
      const apto = await criarPessoa(amb, carla, 10, { nascimento: '2009-01-10' });
      const a2 = await emitir(carla, { pessoaId: apto }, { editalId, modalidadeId });
      await indicar(carla, a2.id, apto);
    });

    it('organização titular: só indica quem tem vínculo em vigor (PESSOA_NAO_VINCULADA_AO_TITULAR)', async () => {
      const { ana, carla } = await criarEquipe(amb);
      const { editalId, modalidadeId } = await criarEdital(ana);
      const org = await criarOrganizacao(carla);
      const dentro = await criarPessoa(amb, carla, 1);
      const fora = await criarPessoa(amb, carla, 2);
      await vincular(carla, org, dentro, 'RESPONSAVEL');
      const a = await emitir(carla, { organizacaoId: org }, { editalId, modalidadeId });
      await indicar(carla, a.id, dentro);
      const r = await carla
        .post(`/api/v1/autorizacoes/${a.id}/indicacoes`)
        .send({ pessoaId: fora })
        .expect(422);
      expect(r.body.erro.codigo).toBe('PESSOA_NAO_VINCULADA_AO_TITULAR');
    });

    it('titular pessoa física: só ela mesma pode ser indicada', async () => {
      const { ana, carla } = await criarEquipe(amb);
      const { editalId, modalidadeId } = await criarEdital(ana);
      const titular = await criarPessoa(amb, carla, 1);
      const outra = await criarPessoa(amb, carla, 2);
      const a = await emitir(carla, { pessoaId: titular }, { editalId, modalidadeId });
      const r = await carla
        .post(`/api/v1/autorizacoes/${a.id}/indicacoes`)
        .send({ pessoaId: outra })
        .expect(422);
      expect(r.body.erro.codigo).toBe('PESSOA_NAO_VINCULADA_AO_TITULAR');
    });

    it('a mesma pessoa não é indicada duas vezes na autorização (409)', async () => {
      const { ana, carla } = await criarEquipe(amb);
      const { editalId, modalidadeId } = await criarEdital(ana);
      const p = await criarPessoa(amb, carla, 1);
      const a = await emitir(carla, { pessoaId: p }, { editalId, modalidadeId });
      await indicar(carla, a.id, p);
      const r = await carla
        .post(`/api/v1/autorizacoes/${a.id}/indicacoes`)
        .send({ pessoaId: p })
        .expect(409);
      expect(r.body.erro.codigo).toBe('PESSOA_JA_INDICADA');
    });
  });

  it('uma pessoa só em uma autorização vigente: indicar em outra depois de aprovada é recusado (US3-c8)', async () => {
    const { ana, carla, rafael } = await criarEquipe(amb);
    const e1 = await criarEdital(ana, { numero: '01' });
    const e2 = await criarEdital(ana, { numero: '02' });
    const org = await criarOrganizacao(carla);
    const p = await criarPessoa(amb, carla, 1);
    await vincular(carla, org, p);
    const a1 = await emitir(carla, { organizacaoId: org }, e1);
    const a2 = await emitir(carla, { organizacaoId: org }, e2);
    await aprovar(rafael, (await indicar(carla, a1.id, p)).id).expect(200);
    const r = await carla
      .post(`/api/v1/autorizacoes/${a2.id}/indicacoes`)
      .send({ pessoaId: p })
      .expect(409);
    expect(r.body.erro.codigo).toBe('PESSOA_JA_EM_AUTORIZACAO_VIGENTE');
  });

  it('edital com regras próprias: duplicidade de uso do helper de edital não interfere', async () => {
    const { ana } = await criarEquipe(amb);
    const pid = (await ana.post('/api/v1/programas').send({ nome: 'Outro' }).expect(201)).body.id;
    await ana.post('/api/v1/editais').send(editalValido(pid)).expect(201);
  });
});
