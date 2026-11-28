import assert from 'node:assert/strict';
import { test } from 'node:test';
import { verificarSql } from './verificar-portabilidade.mjs';

test('aceita SQL padrão', () => {
  assert.deepEqual(
    verificarSql('CREATE TABLE a (id CHAR(36) PRIMARY KEY, n INT, CHECK (n > 0));'),
    [],
  );
  assert.deepEqual(verificarSql('CREATE UNIQUE INDEX i ON a (n);'), []);
});

test('recusa coluna gerada', () => {
  assert.deepEqual(verificarSql('ALTER TABLE a ADD c INT GENERATED ALWAYS AS (n + 1) STORED;'), [
    'coluna gerada',
  ]);
});

test('recusa trigger, função e índice parcial', () => {
  assert.ok(
    verificarSql('CREATE TRIGGER t BEFORE INSERT ON a FOR EACH ROW SET NEW.n = 1;').includes(
      'trigger',
    ),
  );
  assert.ok(
    verificarSql('CREATE FUNCTION f() RETURNS INT RETURN 1;').includes(
      'função ou procedimento armazenado',
    ),
  );
  assert.ok(
    verificarSql('CREATE UNIQUE INDEX i ON a (n) WHERE ativo = 1;').includes('índice parcial'),
  );
});

test('recusa ENGINE e AUTO_INCREMENT', () => {
  assert.deepEqual(verificarSql('CREATE TABLE a (id INT AUTO_INCREMENT) ENGINE=InnoDB;').sort(), [
    'AUTO_INCREMENT/SERIAL (usar UUID gerado pela aplicação)',
    'ENGINE específica do MySQL',
  ]);
});

test('ignora comentários', () => {
  assert.deepEqual(verificarSql('-- CREATE TRIGGER x\n/* GENERATED ALWAYS */ SELECT 1;'), []);
});
