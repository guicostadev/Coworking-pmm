import { describe, expect, it } from 'vitest';
import { CAMPOS_SIGILOSOS, mascararDocumentosNaUrl } from '../src/comum/logs/logs.module.js';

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

  it('mascara CPF colocado no caminho da URL e descarta a query string', () => {
    expect(mascararDocumentosNaUrl('/api/v1/pessoas/10005543339?nome=ana')).toBe(
      '/api/v1/pessoas/[removido]',
    );
    expect(mascararDocumentosNaUrl('/api/v1/pessoas/100.055.433-39')).toBe(
      '/api/v1/pessoas/[removido]',
    );
    expect(mascararDocumentosNaUrl('/api/v1/pessoas/0194a1b2-7c3d-7e4f-8a9b-0c1d2e3f4a5b')).toBe(
      '/api/v1/pessoas/0194a1b2-7c3d-7e4f-8a9b-0c1d2e3f4a5b',
    );
  });
});
