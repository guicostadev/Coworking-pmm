import { describe, expect, it } from 'vitest';
import {
  gerarGrants,
  tabelasDoSchema,
  TABELA_SOMENTE_INSERCAO,
} from '../../scripts/gerar-grants.mjs';

describe('GRANTs do usuário da aplicação', () => {
  const tabelas = ['servidor', TABELA_SOMENTE_INSERCAO];

  it('lê as tabelas dos @@map do schema', () => {
    const lista = tabelasDoSchema(
      'model A {\n @@map("servidor")\n}\nmodel B {\n @@map("registro_auditoria")\n}',
    );
    expect(lista).toEqual(['servidor', 'registro_auditoria']);
  });

  it('auditoria só recebe SELECT e INSERT; as demais tabelas, o CRUD (MySQL)', () => {
    const sql = gerarGrants({
      dialeto: 'mysql',
      usuario: 'app',
      senha: 'x',
      banco: 'coworking',
      tabelas,
    });
    expect(sql).toContain("GRANT SELECT, INSERT ON `coworking`.`registro_auditoria` TO 'app'@'%'");
    expect(sql).toContain(
      "GRANT SELECT, INSERT, UPDATE, DELETE ON `coworking`.`servidor` TO 'app'@'%'",
    );
    expect(sql.join('\n')).not.toMatch(/registro_auditoria.*(UPDATE|DELETE)/);
  });

  it('o mesmo vale no PostgreSQL', () => {
    const sql = gerarGrants({
      dialeto: 'postgres',
      usuario: 'app',
      senha: 'x',
      banco: 'coworking',
      tabelas,
    });
    expect(sql).toContain('GRANT SELECT, INSERT ON "registro_auditoria" TO "app"');
    expect(sql).toContain('GRANT SELECT, INSERT, UPDATE, DELETE ON "servidor" TO "app"');
    // Reaplicar tira o que sobrou antes de conceder de novo.
    expect(sql.indexOf('REVOKE ALL ON "registro_auditoria" FROM "app"')).toBeLessThan(
      sql.indexOf('GRANT SELECT, INSERT ON "registro_auditoria" TO "app"'),
    );
  });

  it('escapa aspas na senha', () => {
    const sql = gerarGrants({
      dialeto: 'mysql',
      usuario: 'app',
      senha: "a'b",
      banco: 'c',
      tabelas,
    });
    expect(sql[0]).toContain("IDENTIFIED BY 'a''b'");
  });
});
