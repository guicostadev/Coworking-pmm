import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { iniciarBanco, tipoBancoAtual, type BancoDeTeste } from '../suporte/bancos.js';

// Prova que a matriz MySQL/PostgreSQL está de pé. Precisa de Docker.
describe(`banco de testes (${tipoBancoAtual()})`, () => {
  let banco: BancoDeTeste;
  beforeAll(async () => {
    banco = await iniciarBanco();
  }, 180_000);
  afterAll(async () => {
    await banco?.parar();
  });

  it('sobe e entrega uma URL de conexão', () => {
    expect(banco.url).toMatch(/^(mysql|postgres(ql)?):\/\//);
  });
});
