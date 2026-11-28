import { PrismaClient } from '../../src/gerado/prisma/client.js';
import { inject } from 'vitest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { gerarGrants, tabelasDoSchema } from '../../scripts/gerar-grants.mjs';
import { readFileSync } from 'node:fs';
import { AuditoriaService } from '../../src/comum/auditoria/auditoria.service.js';
import { criarAdaptador } from '../../src/comum/prisma/adaptador.js';
import { novoId } from '../../src/comum/ids.js';
import { iniciarAmbiente, type Ambiente } from '../suporte/ambiente.js';

describe('log de auditoria (FR-039)', () => {
  let amb: Ambiente;
  let auditoria: AuditoriaService;
  beforeAll(async () => {
    amb = await iniciarAmbiente();
    auditoria = amb.app.get(AuditoriaService);
  });
  afterAll(async () => amb.fechar());
  beforeEach(async () => {
    await amb.limpar();
    await amb.semearPerfis();
  });

  it('grava o evento junto com a alteração na mesma transação', async () => {
    const { id } = await amb.criarServidor({ usuario: 'ana' });
    await auditoria.emTransacao(async (tx, auditar) => {
      await tx.perfil.create({ data: { id: novoId(), nome: 'Auditoria' } });
      await auditar({
        servidorId: id,
        acao: 'perfil.criar',
        entidade: 'perfil',
        depois: { nome: 'Auditoria' },
      });
    });
    expect(await amb.prisma.perfil.count({ where: { nome: 'Auditoria' } })).toBe(1);
    const registros = await amb.prisma.registroAuditoria.findMany();
    expect(registros).toHaveLength(1);
    expect(registros[0]).toMatchObject({
      servidorId: id,
      acao: 'perfil.criar',
      entidade: 'perfil',
      ator: 'SERVIDOR',
    });
    expect(registros[0]?.ocorridoEm).toBeInstanceOf(Date);
  });

  it('se a transação desfaz, o registro de auditoria some junto (e a alteração também)', async () => {
    const { id } = await amb.criarServidor({ usuario: 'ana' });
    await expect(
      auditoria.emTransacao(async (tx, auditar) => {
        await tx.perfil.create({ data: { id: novoId(), nome: 'Fantasma' } });
        await auditar({ servidorId: id, acao: 'perfil.criar', entidade: 'perfil' });
        throw new Error('falha depois de auditar');
      }),
    ).rejects.toThrow('falha depois de auditar');
    expect(await amb.prisma.registroAuditoria.count()).toBe(0);
    expect(await amb.prisma.perfil.count({ where: { nome: 'Fantasma' } })).toBe(0);
  });

  it('não grava CPF, nascimento ou telefone em claro em antes/depois', async () => {
    await auditoria.emTransacao(async (_tx, auditar) => {
      await auditar({
        servidorId: null,
        acao: 'pessoa.atualizar',
        entidade: 'pessoa',
        antes: { nome: 'Maria', cpf: '52998224725', telefone: '44999990000' },
        depois: { nome: 'Maria S.', cpf: '529.982.247-25', observacao: 'titular 52998224725' },
      });
    });
    const r = await amb.prisma.registroAuditoria.findFirstOrThrow();
    const texto = JSON.stringify([r.antes, r.depois]);
    expect(texto).not.toMatch(/52998224725|529\.982\.247-25|44999990000/);
    expect(r.antes).toMatchObject({ nome: 'Maria' });
    expect(r.ator).toBe('SISTEMA'); // sem servidor = rotina do sistema
  });

  it('o usuário da aplicação só consegue inserir e consultar a auditoria (sem UPDATE nem DELETE)', async () => {
    const tipo = inject('bancoTipo');
    const url = new URL(inject('bancoUrl'));
    const banco = url.pathname.replace('/', '');
    const usuario = 'app_teste';
    const senha = 'app-teste-senha';
    const tabelas = tabelasDoSchema(
      readFileSync(new URL('../../prisma/schema.prisma', import.meta.url), 'utf8'),
    );
    // Criar usuário e conceder privilégios exige administrador: no MySQL do contêiner é o root;
    // no PostgreSQL o usuário do teste já é superusuário.
    const urlAdmin = new URL(url);
    if (tipo === 'mysql' && !process.env.TEST_DATABASE_URL) {
      urlAdmin.username = 'root';
      urlAdmin.password = 'root';
    }
    const admin = new PrismaClient({ adapter: criarAdaptador(urlAdmin.toString()) });
    try {
      if (tipo === 'mysql') await admin.$executeRawUnsafe(`DROP USER IF EXISTS '${usuario}'@'%'`);
      for (const sql of gerarGrants({ dialeto: tipo, usuario, senha, banco, tabelas })) {
        await admin.$executeRawUnsafe(sql);
      }
    } finally {
      await admin.$disconnect();
    }
    const restrita = new URL(url);
    restrita.username = usuario;
    restrita.password = senha;
    const app = new PrismaClient({ adapter: criarAdaptador(restrita.toString()) });
    try {
      await app.registroAuditoria.create({
        data: { id: novoId(), acao: 'teste', entidade: 'teste' },
      });
      expect(await app.registroAuditoria.count()).toBe(1);
      await expect(app.registroAuditoria.deleteMany()).rejects.toThrow();
      await expect(
        app.registroAuditoria.updateMany({ data: { acao: 'adulterado' } }),
      ).rejects.toThrow();
      expect(await app.registroAuditoria.count()).toBe(1);
      // As demais tabelas seguem com CRUD normal.
      await app.feriado.count();
      await app.perfil.create({ data: { id: novoId(), nome: 'Criado pela app' } });
      await app.perfil.deleteMany({ where: { nome: 'Criado pela app' } });
    } finally {
      await app.$disconnect();
    }
  });
});
