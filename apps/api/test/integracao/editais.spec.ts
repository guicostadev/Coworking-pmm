import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { iniciarAmbiente, type Ambiente } from '../suporte/ambiente.js';
import { definirFuncionamento, editalValido } from '../suporte/us1.js';

describe('programas, editais e modalidades (US1, FR-004, FR-005, FR-006)', () => {
  let amb: Ambiente;
  beforeAll(async () => {
    amb = await iniciarAmbiente();
  });
  afterAll(async () => amb.fechar());
  beforeEach(async () => {
    await amb.limpar();
    await amb.semearPerfis();
    await amb.criarServidor({ usuario: 'ana', perfis: ['Administrador'] });
    await amb.criarServidor({ usuario: 'bruno', perfis: ['Recepção'] });
  });

  async function programa(ana: Awaited<ReturnType<Ambiente['entrar']>>) {
    return (await ana.post('/api/v1/programas').send({ nome: 'Impulso Maringá' }).expect(201)).body
      .id as string;
  }

  it('programa: cria, edita, lista; nome duplicado é recusado', async () => {
    const ana = await amb.entrar('ana');
    const id = await programa(ana);
    await ana
      .put(`/api/v1/programas/${id}`)
      .send({ nome: 'Impulso Maringá', descricao: 'Política pública', ativo: true })
      .expect(200);
    const dup = await ana.post('/api/v1/programas').send({ nome: 'Impulso Maringá' }).expect(409);
    expect(dup.body.erro.codigo).toBe('NOME_DUPLICADO');
    expect((await ana.get('/api/v1/programas').expect(200)).body.itens).toHaveLength(1);
  });

  it('edital: cria com regras padrão; duplicidade e vigência inválida são recusadas', async () => {
    const ana = await amb.entrar('ana');
    const pid = await programa(ana);
    const e = await ana.post('/api/v1/editais').send(editalValido(pid)).expect(201);
    expect(e.body.vigenciaPadraoMeses).toBe(6);
    expect(e.body.permiteRenovacao).toBe(true);
    const dup = await ana.post('/api/v1/editais').send(editalValido(pid)).expect(409);
    expect(dup.body.erro.codigo).toBe('EDITAL_DUPLICADO');
    const vig = await ana
      .post('/api/v1/editais')
      .send({
        ...editalValido(pid),
        numero: '02',
        vigenciaInicio: '2026-12-31',
        vigenciaFim: '2026-01-01',
      })
      .expect(422);
    expect(vig.body.erro.codigo).toBe('VIGENCIA_INVALIDA');
  });

  it('edital: edita regras e registra auditoria com antes e depois', async () => {
    const ana = await amb.entrar('ana');
    const pid = await programa(ana);
    const e = await ana.post('/api/v1/editais').send(editalValido(pid)).expect(201);
    await ana
      .put(`/api/v1/editais/${e.body.id}`)
      .send({ ...editalValido(pid), aceitaMenores: true, idadeMinima: 16 })
      .expect(200);
    const reg = await amb.prisma.registroAuditoria.findFirstOrThrow({
      where: { acao: 'edital.alterar' },
    });
    expect(reg.antes).toMatchObject({ aceitaMenores: false });
    expect(reg.depois).toMatchObject({ aceitaMenores: true, idadeMinima: 16 });
  });

  describe('modalidades', () => {
    it('cria modalidade cuja carga cabe nos turnos do funcionamento', async () => {
      const ana = await amb.entrar('ana');
      await definirFuncionamento(ana);
      const e = await ana
        .post('/api/v1/editais')
        .send(editalValido(await programa(ana)))
        .expect(201);
      const m = await ana
        .post(`/api/v1/editais/${e.body.id}/modalidades`)
        .send({
          nome: 'Meio período',
          frequenciaMinDias: 3,
          cargaHorariaSemanalMin: 1200,
          turnos: ['Manhã'],
          vagas: 6,
        })
        .expect(201);
      expect(m.body.turnos).toEqual(['Manhã']);
      const lista = await ana.get(`/api/v1/editais/${e.body.id}`).expect(200);
      expect(lista.body.modalidades).toHaveLength(1);
    });

    it('recusa carga maior que os turnos comportam', async () => {
      const ana = await amb.entrar('ana');
      await definirFuncionamento(ana);
      const e = await ana
        .post('/api/v1/editais')
        .send(editalValido(await programa(ana)))
        .expect(201);
      const r = await ana
        .post(`/api/v1/editais/${e.body.id}/modalidades`)
        .send({
          nome: 'Excesso',
          frequenciaMinDias: 3,
          cargaHorariaSemanalMin: 1201,
          turnos: ['Manhã'],
          vagas: 1,
        })
        .expect(422);
      expect(r.body.erro.codigo).toBe('CARGA_INCOMPATIVEL_COM_FUNCIONAMENTO');
    });

    it('recusa turno que não existe no funcionamento', async () => {
      const ana = await amb.entrar('ana');
      await definirFuncionamento(ana);
      const e = await ana
        .post('/api/v1/editais')
        .send(editalValido(await programa(ana)))
        .expect(201);
      const r = await ana
        .post(`/api/v1/editais/${e.body.id}/modalidades`)
        .send({
          nome: 'Noite',
          frequenciaMinDias: 1,
          cargaHorariaSemanalMin: 60,
          turnos: ['Noite'],
          vagas: 1,
        })
        .expect(422);
      expect(r.body.erro.codigo).toBe('CARGA_INCOMPATIVEL_COM_FUNCIONAMENTO');
    });

    it('a soma das vagas das modalidades não passa das vagas do edital', async () => {
      const ana = await amb.entrar('ana');
      await definirFuncionamento(ana);
      const e = await ana
        .post('/api/v1/editais')
        .send(editalValido(await programa(ana)))
        .expect(201);
      const corpo = (nome: string, vagas: number) => ({
        nome,
        frequenciaMinDias: 1,
        cargaHorariaSemanalMin: 60,
        turnos: ['Manhã'],
        vagas,
      });
      const a = await ana
        .post(`/api/v1/editais/${e.body.id}/modalidades`)
        .send(corpo('A', 6))
        .expect(201);
      const r = await ana
        .post(`/api/v1/editais/${e.body.id}/modalidades`)
        .send(corpo('B', 5))
        .expect(422);
      expect(r.body.erro.codigo).toBe('VAGAS_EXCEDEM_EDITAL');
      await ana.post(`/api/v1/editais/${e.body.id}/modalidades`).send(corpo('B', 4)).expect(201);
      // editar a própria modalidade não conta duas vezes
      await ana
        .put(`/api/v1/editais/${e.body.id}/modalidades/${a.body.id}`)
        .send(corpo('A', 6))
        .expect(200);
    });
  });

  it('Recepção não gerencia editais (403)', async () => {
    const bruno = await amb.entrar('bruno');
    await bruno.post('/api/v1/programas').send({ nome: 'X' }).expect(403);
    await bruno.get('/api/v1/programas').expect(403);
  });
});
