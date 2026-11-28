import { describe, expect, it } from 'vitest';
import { CAMPOS_SIGILOSOS } from '../src/comum/logs/logs.module.js';

describe('logs sem dados pessoais', () => {
  it('oculta CPF, senha, nascimento, telefone, código e cookies', () => {
    for (const campo of [
      'cpf',
      'senha',
      'nascimento',
      'telefone',
      'req.body.codigo',
      'req.headers.cookie',
    ]) {
      expect(CAMPOS_SIGILOSOS).toContain(campo);
    }
  });
});
