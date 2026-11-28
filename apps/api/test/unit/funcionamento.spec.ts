import { describe, expect, it } from 'vitest';
import {
  cargaCabeNosTurnos,
  validarTurnos,
} from '../../src/modulos/coworking/regras-funcionamento.js';

const t = (diaSemana: number, nome: string, inicio: string, fim: string) => ({
  diaSemana,
  nome,
  inicio,
  fim,
  exigeReserva: false,
});

describe('regras de funcionamento (FR-002, FR-005)', () => {
  it('aceita turnos em sequência e em dias diferentes', () => {
    expect(
      validarTurnos([
        t(1, 'Manhã', '08:00', '12:00'),
        t(1, 'Tarde', '13:00', '17:00'),
        t(2, 'Manhã', '08:00', '12:00'),
      ]),
    ).toBeNull();
  });

  it('aceita turnos que se encostam (fim = início do seguinte)', () => {
    expect(
      validarTurnos([t(1, 'Manhã', '08:00', '12:00'), t(1, 'Tarde', '12:00', '17:00')]),
    ).toBeNull();
  });

  it('recusa turnos sobrepostos no mesmo dia', () => {
    expect(validarTurnos([t(1, 'Manhã', '08:00', '12:30'), t(1, 'Tarde', '12:00', '17:00')])).toBe(
      'TURNOS_SOBREPOSTOS',
    );
  });

  it('turnos de dias diferentes não se sobrepõem', () => {
    expect(
      validarTurnos([t(1, 'Manhã', '08:00', '12:00'), t(2, 'Manhã', '08:00', '12:00')]),
    ).toBeNull();
  });

  it('recusa fim igual ou anterior ao início', () => {
    expect(validarTurnos([t(1, 'Manhã', '12:00', '08:00')])).toBe('FIM_ANTES_INICIO');
    expect(validarTurnos([t(1, 'Manhã', '08:00', '08:00')])).toBe('FIM_ANTES_INICIO');
  });

  it('a carga semanal cabe quando não passa do total dos turnos escolhidos na semana', () => {
    const turnos = [
      t(1, 'Manhã', '08:00', '12:00'),
      t(2, 'Manhã', '08:00', '12:00'),
      t(1, 'Tarde', '13:00', '17:00'),
    ];
    expect(cargaCabeNosTurnos(480, ['Manhã'], turnos)).toBe(true); // 2 × 4 h
    expect(cargaCabeNosTurnos(481, ['Manhã'], turnos)).toBe(false);
    expect(cargaCabeNosTurnos(720, ['Manhã', 'Tarde'], turnos)).toBe(true);
  });

  it('turno que não existe no funcionamento não comporta carga', () => {
    expect(cargaCabeNosTurnos(60, ['Noite'], [t(1, 'Manhã', '08:00', '12:00')])).toBe(false);
  });
});
