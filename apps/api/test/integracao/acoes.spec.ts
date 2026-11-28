import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { novoId } from '../../src/comum/ids.js';
import { iniciarAmbiente, type Ambiente } from '../suporte/ambiente.js';
import { definirFuncionamento } from '../suporte/us1.js';

describe('ações de instituições parceiras (US1, FR-004A)', () => {
  let amb: Ambiente;
  beforeAll(async () => {
    amb = await iniciarAmbiente();
  });
  afterAll(async () => amb.fechar());
  beforeEach(async () => {
    await amb.limpar();
    await amb.semearPerfis();
    await amb.criarServidor({ usuario: 'ana', perfis: ['Administrador'] });
  });

  const org = (tipo: 'INSTITUICAO' | 'EMPRESA', cnpj: string) =>
    amb.prisma.organizacao.create({
      data: { id: novoId(), tipo, cnpj, razaoSocial: `Org ${cnpj}` },
    });

  const corpo = (organizacaoId: string, horarios = [{ diaSemana: 2, turno: 'Manhã' }]) => ({
    nome: 'Curso de Programação',
    organizacaoId,
    periodoInicio: '2026-03-01',
    periodoFim: '2026-06-30',
    horarios,
    vagas: 20,
  });

  it('cria ação de instituição com horários dentro do funcionamento', async () => {
    const ana = await amb.entrar('ana');
    await definirFuncionamento(ana);
    const inst = await org('INSTITUICAO', '11111111000111');
    const r = await ana.post('/api/v1/acoes').send(corpo(inst.id)).expect(201);
    expect(r.body.horarios).toEqual([{ diaSemana: 2, turno: 'Manhã' }]);
    expect((await ana.get('/api/v1/acoes').expect(200)).body.itens).toHaveLength(1);
    await ana
      .put(`/api/v1/acoes/${r.body.id}`)
      .send({ ...corpo(inst.id), vagas: 25 })
      .expect(200);
  });

  it('recusa organização que não é instituição', async () => {
    const ana = await amb.entrar('ana');
    await definirFuncionamento(ana);
    const emp = await org('EMPRESA', '22222222000122');
    const r = await ana.post('/api/v1/acoes').send(corpo(emp.id)).expect(422);
    expect(r.body.erro.codigo).toBe('ORGANIZACAO_NAO_E_INSTITUICAO');
  });

  it('recusa horário fora do funcionamento (turno ou dia inexistente)', async () => {
    const ana = await amb.entrar('ana');
    await definirFuncionamento(ana);
    const inst = await org('INSTITUICAO', '33333333000133');
    const noite = await ana
      .post('/api/v1/acoes')
      .send(corpo(inst.id, [{ diaSemana: 2, turno: 'Noite' }]))
      .expect(422);
    expect(noite.body.erro.codigo).toBe('HORARIO_FORA_DO_FUNCIONAMENTO');
    const domingo = await ana
      .post('/api/v1/acoes')
      .send(corpo(inst.id, [{ diaSemana: 0, turno: 'Manhã' }]))
      .expect(422);
    expect(domingo.body.erro.codigo).toBe('HORARIO_FORA_DO_FUNCIONAMENTO');
  });

  it('recusa período invertido', async () => {
    const ana = await amb.entrar('ana');
    await definirFuncionamento(ana);
    const inst = await org('INSTITUICAO', '44444444000144');
    const r = await ana
      .post('/api/v1/acoes')
      .send({ ...corpo(inst.id), periodoInicio: '2026-07-01' })
      .expect(422);
    expect(r.body.erro.codigo).toBe('VIGENCIA_INVALIDA');
  });
});
