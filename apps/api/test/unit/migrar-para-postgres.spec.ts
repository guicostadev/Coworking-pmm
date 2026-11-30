import { describe, expect, it } from 'vitest';
import {
  normalizar,
  ordenarAutoReferencia,
  ordenarTabelas,
  paraPostgres,
} from '../../scripts/migrar-para-postgres.mjs';

describe('cópia MySQL → PostgreSQL: funções puras (T115)', () => {
  it('ordena pais antes dos filhos e ignora a auto-referência', () => {
    const ordem = ordenarTabelas(
      ['indicacao', 'autorizacao', 'pessoa', 'edital'],
      [
        { filha: 'indicacao', pai: 'autorizacao' },
        { filha: 'indicacao', pai: 'pessoa' },
        { filha: 'autorizacao', pai: 'edital' },
        { filha: 'autorizacao', pai: 'autorizacao' },
      ],
    );
    expect(ordem.indexOf('edital')).toBeLessThan(ordem.indexOf('autorizacao'));
    expect(ordem.indexOf('autorizacao')).toBeLessThan(ordem.indexOf('indicacao'));
    expect(ordem.indexOf('pessoa')).toBeLessThan(ordem.indexOf('indicacao'));
  });

  it('recusa ciclo entre tabelas', () => {
    expect(() =>
      ordenarTabelas(
        ['a', 'b'],
        [
          { filha: 'a', pai: 'b' },
          { filha: 'b', pai: 'a' },
        ],
      ),
    ).toThrow(/Ciclo/);
  });

  it('põe a linha-pai antes da filha na auto-referência', () => {
    const linhas = [
      { id: 'c', pai: 'b' },
      { id: 'b', pai: 'a' },
      { id: 'a', pai: null },
    ];
    expect(ordenarAutoReferencia(linhas, 'id', ['pai']).map((l) => l.id)).toEqual(['a', 'b', 'c']);
  });

  it('recusa auto-referência com pai inexistente', () => {
    expect(() => ordenarAutoReferencia([{ id: 'x', pai: 'fantasma' }], 'id', ['pai'])).toThrow();
  });

  it('converte booleano e JSON do MySQL para o PostgreSQL', () => {
    expect(paraPostgres(1, 'boolean')).toBe(true);
    expect(paraPostgres(0, 'boolean')).toBe(false);
    expect(paraPostgres({ a: 1 }, 'jsonb')).toBe('{"a":1}');
    expect(paraPostgres('{"a":1}', 'json')).toBe('{"a":1}');
    expect(paraPostgres(null, 'boolean')).toBeNull();
  });

  it('normaliza igual nos dois bancos (datas, JSON, bytes, booleanos)', () => {
    const ts = 'timestamp without time zone';
    expect(normalizar('2026-11-30 12:00:00.120', ts)).toBe(
      normalizar('2026-11-30 12:00:00.12', ts),
    );
    expect(normalizar('2026-11-30 00:00:00.000', 'date')).toBe(normalizar('2026-11-30', 'date'));
    expect(normalizar('{"b":2,"a":1}', 'json')).toBe(normalizar({ a: 1, b: 2 }, 'jsonb'));
    expect(normalizar(1, 'boolean')).toBe(normalizar(true, 'boolean'));
    expect(normalizar(Buffer.from([1, 255]), 'bytea')).toBe('01ff');
    expect(normalizar(null, 'text')).toBe(normalizar(undefined, 'text'));
    expect(normalizar('a', 'text')).not.toBe(normalizar('b', 'text'));
  });
});
