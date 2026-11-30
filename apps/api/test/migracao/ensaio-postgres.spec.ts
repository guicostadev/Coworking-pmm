import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { migrar } from '../../scripts/migrar-para-postgres.mjs';
import { iniciarAmbiente, type Ambiente } from '../suporte/ambiente.js';
import { iniciarBanco, type BancoDeTeste } from '../suporte/bancos.js';
import { aplicarSchema } from '../suporte/schema.js';
import { PNG_DE_TESTE } from '../suporte/us1.js';
import { cadastrarPessoa, organizacaoValida, pessoaValida } from '../suporte/us2.js';

/**
 * T115: ensaio da migração. Popula um MySQL pela API real (pessoa com campos cifrados e foto,
 * organização, auditoria com JSON, perfis e servidores), copia para um PostgreSQL novo e confere
 * contagem e resumo de cada tabela. Constituição, VII e research R5: a troca de banco é planejada.
 */
describe('ensaio da migração MySQL → PostgreSQL (T115)', () => {
  let mysql: BancoDeTeste;
  let postgres: BancoDeTeste;
  let amb: Ambiente;
  let dir: string;

  beforeAll(async () => {
    delete process.env.TEST_DATABASE_URL;
    mysql = await iniciarBanco('mysql');
    aplicarSchema('mysql', mysql.url);
    postgres = await iniciarBanco('postgres');
    aplicarSchema('postgres', postgres.url);

    dir = await mkdtemp(join(tmpdir(), 'cowork-migracao-'));
    process.env.ARQUIVOS_DIR = dir;
    process.env.AMBIENTE_BANCO_URL = mysql.url;
    amb = await iniciarAmbiente();
    await amb.semearPerfis();
    await amb.criarServidor({ usuario: 'carla', perfis: ['Atendimento'] });
    const carla = await amb.entrar('carla');
    await cadastrarPessoa(carla, pessoaValida(0), PNG_DE_TESTE).expect(201);
    await cadastrarPessoa(
      carla,
      pessoaValida(1, { nomeCompleto: 'José da Conceição Ñandú 🚀', projetoNome: 'Ação & cia' }),
    ).expect(201);
    await carla.post('/api/v1/organizacoes').send(organizacaoValida()).expect(201);
  });

  afterAll(async () => {
    await amb?.fechar();
    await mysql?.parar();
    await postgres?.parar();
    if (dir) await rm(dir, { recursive: true, force: true });
    delete process.env.ARQUIVOS_DIR;
    delete process.env.AMBIENTE_BANCO_URL;
  });

  it('copia todas as tabelas e a conferência bate; recusa copiar de novo; detecta alteração', async () => {
    const r = await migrar({ origemUrl: mysql.url, destinoUrl: postgres.url });
    expect(r.tabelas.filter((t) => !t.ok)).toEqual([]);
    expect(r.ok).toBe(true);
    const total = (nome: string) => r.tabelas.find((t) => t.tabela === nome)?.destino;
    expect(total('pessoa')).toBe(2);
    expect(total('organizacao')).toBe(1);
    expect(total('arquivo')).toBeGreaterThanOrEqual(1);
    expect(total('registro_auditoria')).toBeGreaterThan(0);

    // Segunda cópia no mesmo destino: recusa (só roda em banco vazio) e não altera nada.
    await expect(migrar({ origemUrl: mysql.url, destinoUrl: postgres.url })).rejects.toThrow(
      /não está vazio/,
    );
    expect(
      (await migrar({ origemUrl: mysql.url, destinoUrl: postgres.url, soVerificar: true })).ok,
    ).toBe(true);

    // Uma alteração no destino é apontada pela conferência.
    const cliente = new pg.Client({ connectionString: postgres.url });
    await cliente.connect();
    try {
      await cliente.query(
        `update pessoa set nome_completo = 'Alterado' where id = (select id from pessoa limit 1)`,
      );
    } finally {
      await cliente.end();
    }
    const depois = await migrar({
      origemUrl: mysql.url,
      destinoUrl: postgres.url,
      soVerificar: true,
    });
    expect(depois.ok).toBe(false);
    expect(depois.tabelas.filter((t) => !t.ok).map((t) => t.tabela)).toEqual(['pessoa']);
  });
});
