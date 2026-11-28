import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaPg } from '@prisma/adapter-pg';
import { describe, expect, it } from 'vitest';
import { criarAdaptador, dialetoDaUrl } from '../../src/comum/prisma/adaptador.js';

describe('adaptador do banco', () => {
  it('escolhe o dialeto pela URL', () => {
    expect(dialetoDaUrl('mysql://u:p@h:3306/db')).toBe('mysql');
    expect(dialetoDaUrl('postgres://u:p@h:5432/db')).toBe('postgres');
    expect(dialetoDaUrl('postgresql://u:p@h:5432/db')).toBe('postgres');
  });
  it('cria o adaptador correspondente', () => {
    expect(criarAdaptador('mysql://u:p@localhost:3306/db')).toBeInstanceOf(PrismaMariaDb);
    expect(criarAdaptador('postgres://u:p@localhost:5432/db')).toBeInstanceOf(PrismaPg);
  });
  it('recusa outros esquemas sem vazar a URL (tem senha)', () => {
    expect(() => dialetoDaUrl('sqlite://segredo123@x')).toThrow(/mysql/);
    try {
      dialetoDaUrl('sqlite://segredo123@x');
    } catch (e) {
      expect(String(e)).not.toContain('segredo123');
    }
  });
});
