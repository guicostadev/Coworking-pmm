import { afterEach, describe, expect, it, vi } from 'vitest';
import { chamarApi, ErroDaApi } from '../src/api-cliente';

describe('cliente da API', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('converte erro no formato padrão em ErroDaApi', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 403,
        json: async () => ({ erro: { codigo: 'SEM_PERMISSAO', mensagem: 'Acesso negado.' } }),
      }),
    );
    await expect(chamarApi('/eu')).rejects.toMatchObject({
      status: 403,
      detalhe: { codigo: 'SEM_PERMISSAO' },
    });
    await expect(chamarApi('/eu')).rejects.toBeInstanceOf(ErroDaApi);
  });

  it('usa mensagem genérica quando a resposta não segue o formato', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: false, status: 500, json: async () => null }),
    );
    await expect(chamarApi('/x')).rejects.toMatchObject({ detalhe: { codigo: 'ERRO_INTERNO' } });
  });
});
