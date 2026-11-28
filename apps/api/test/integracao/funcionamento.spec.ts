import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { iniciarAmbiente, type Ambiente } from '../suporte/ambiente.js';

const turno = (
  diaSemana: number,
  nome: string,
  inicio: string,
  fim: string,
  exigeReserva = false,
) => ({
  diaSemana,
  nome,
  inicio,
  fim,
  exigeReserva,
});

describe('funcionamento, espaços, exceções e feriados (US1, FR-002, FR-003)', () => {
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

  it('administrador define o horário e o GET devolve a versão vigente na data', async () => {
    const ana = await amb.entrar('ana');
    await ana
      .post('/api/v1/funcionamento')
      .send({
        vigenteDesde: '2026-01-01',
        turnos: [turno(1, 'Manhã', '08:00', '12:00'), turno(1, 'Noite', '18:00', '22:00', true)],
      })
      .expect(201);
    await ana
      .post('/api/v1/funcionamento')
      .send({ vigenteDesde: '2026-07-01', turnos: [turno(1, 'Manhã', '09:00', '12:00')] })
      .expect(201);

    const antes = await ana.get('/api/v1/funcionamento?data=2026-03-02').expect(200);
    expect(antes.body.turnos).toHaveLength(2);
    expect(antes.body.turnos.find((x: { nome: string }) => x.nome === 'Noite').exigeReserva).toBe(
      true,
    );
    const depois = await ana.get('/api/v1/funcionamento?data=2026-08-03').expect(200);
    expect(depois.body.turnos).toHaveLength(1);
    expect(depois.body.turnos[0].inicio).toBe('09:00');
  });

  it('recusa turnos sobrepostos e fim antes do início', async () => {
    const ana = await amb.entrar('ana');
    const a = await ana
      .post('/api/v1/funcionamento')
      .send({
        vigenteDesde: '2026-01-01',
        turnos: [turno(1, 'A', '08:00', '12:30'), turno(1, 'B', '12:00', '17:00')],
      })
      .expect(422);
    expect(a.body.erro.codigo).toBe('TURNOS_SOBREPOSTOS');
    const b = await ana
      .post('/api/v1/funcionamento')
      .send({ vigenteDesde: '2026-01-01', turnos: [turno(1, 'A', '12:00', '08:00')] })
      .expect(422);
    expect(b.body.erro.codigo).toBe('FIM_ANTES_INICIO');
  });

  it('a alteração fica na auditoria', async () => {
    const ana = await amb.entrar('ana');
    await ana
      .post('/api/v1/funcionamento')
      .send({ vigenteDesde: '2026-01-01', turnos: [turno(1, 'Manhã', '08:00', '12:00')] })
      .expect(201);
    expect(
      await amb.prisma.registroAuditoria.count({
        where: { entidade: 'configuracao_funcionamento' },
      }),
    ).toBe(1);
  });

  it('Recepção consulta mas não altera (403)', async () => {
    const bruno = await amb.entrar('bruno');
    await bruno.get('/api/v1/funcionamento').expect(200);
    await bruno
      .post('/api/v1/funcionamento')
      .send({ vigenteDesde: '2026-01-01', turnos: [turno(1, 'Manhã', '08:00', '12:00')] })
      .expect(403);
    await bruno.post('/api/v1/espacos-trabalho').send({ nome: 'X', capacidade: 4 }).expect(403);
  });

  it('sem login, 401', async () => {
    await amb.http().get('/api/v1/funcionamento').expect(401);
  });

  describe('espaços de trabalho', () => {
    it('cria, lista e edita; nome duplicado e capacidade inválida são recusados', async () => {
      const ana = await amb.entrar('ana');
      const criado = await ana
        .post('/api/v1/espacos-trabalho')
        .send({ nome: 'Sala 1', capacidade: 6 })
        .expect(201);
      await ana
        .put(`/api/v1/espacos-trabalho/${criado.body.id}`)
        .send({ nome: 'Sala 1', capacidade: 8, ativo: true })
        .expect(200);
      const lista = await ana.get('/api/v1/espacos-trabalho').expect(200);
      expect(lista.body.itens[0].capacidade).toBe(8);
      const dup = await ana
        .post('/api/v1/espacos-trabalho')
        .send({ nome: 'Sala 1', capacidade: 2 })
        .expect(409);
      expect(dup.body.erro.codigo).toBe('NOME_DUPLICADO');
      const cap = await ana
        .post('/api/v1/espacos-trabalho')
        .send({ nome: 'Sala 2', capacidade: 0 })
        .expect(422);
      expect(cap.body.erro.codigo).toBe('CAPACIDADE_INVALIDA');
    });
  });

  describe('exceções de data', () => {
    it('fechamento exige motivo e aparece no funcionamento da data', async () => {
      const ana = await amb.entrar('ana');
      await ana
        .post('/api/v1/funcionamento')
        .send({ vigenteDesde: '2026-01-01', turnos: [turno(1, 'Manhã', '08:00', '12:00')] })
        .expect(201);
      const sem = await ana
        .post('/api/v1/excecoes-data')
        .send({ data: '2026-03-02', tipo: 'FECHADO', motivo: '  ' })
        .expect(422);
      expect(sem.body.erro.codigo).toBe('MOTIVO_OBRIGATORIO');
      await ana
        .post('/api/v1/excecoes-data')
        .send({ data: '2026-03-02', tipo: 'FECHADO', motivo: 'Dedetização' })
        .expect(201);
      const dia = await ana.get('/api/v1/funcionamento?data=2026-03-02').expect(200);
      expect(dia.body.excecoes).toHaveLength(1);
      expect(dia.body.excecoes[0].motivo).toBe('Dedetização');
    });

    it('horário especial exige início e fim válidos', async () => {
      const ana = await amb.entrar('ana');
      await ana
        .post('/api/v1/excecoes-data')
        .send({
          data: '2026-03-02',
          tipo: 'HORARIO_ESPECIAL',
          inicio: '14:00',
          fim: '10:00',
          motivo: 'Evento',
        })
        .expect(422);
    });
  });

  describe('feriados', () => {
    it('cadastra, lista e remove; data duplicada é recusada', async () => {
      const ana = await amb.entrar('ana');
      const f = await ana
        .post('/api/v1/feriados')
        .send({ data: '2026-12-25', descricao: 'Natal', abrangencia: 'NACIONAL' })
        .expect(201);
      const dup = await ana
        .post('/api/v1/feriados')
        .send({ data: '2026-12-25', descricao: 'Natal 2', abrangencia: 'NACIONAL' })
        .expect(409);
      expect(dup.body.erro.codigo).toBe('DATA_DUPLICADA');
      expect((await ana.get('/api/v1/feriados').expect(200)).body.itens).toHaveLength(1);
      await ana.delete(`/api/v1/feriados/${f.body.id}`).expect(204);
      expect((await ana.get('/api/v1/feriados').expect(200)).body.itens).toHaveLength(0);
    });
  });
});
