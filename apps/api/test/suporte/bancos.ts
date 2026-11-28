import { MySqlContainer } from '@testcontainers/mysql';
import { PostgreSqlContainer } from '@testcontainers/postgresql';

/**
 * Banco de dados dos testes de integração. A matriz do CI roda a suíte duas vezes:
 *   DB=mysql pnpm test:integracao   e   DB=postgres pnpm test:integracao
 * (research R6, item 7: os dois bancos desde o primeiro dia).
 */
export type TipoBanco = 'mysql' | 'postgres';

export interface BancoDeTeste {
  tipo: TipoBanco;
  url: string;
  parar(): Promise<void>;
}

export function tipoBancoAtual(): TipoBanco {
  const v = process.env.DB ?? 'mysql';
  if (v !== 'mysql' && v !== 'postgres')
    throw new Error(`DB inválido: ${v} (use mysql ou postgres)`);
  return v;
}

export async function iniciarBanco(tipo: TipoBanco = tipoBancoAtual()): Promise<BancoDeTeste> {
  if (tipo === 'mysql') {
    const c = await new MySqlContainer('mysql:8.4')
      .withDatabase('coworking')
      .withUsername('coworking')
      .withUserPassword('coworking')
      .withCommand(['--character-set-server=utf8mb4', '--collation-server=utf8mb4_0900_ai_ci'])
      .start();
    return { tipo, url: c.getConnectionUri(), parar: async () => void (await c.stop()) };
  }
  const c = await new PostgreSqlContainer('postgres:17-alpine')
    .withDatabase('coworking')
    .withUsername('coworking')
    .withPassword('coworking')
    .start();
  return { tipo, url: c.getConnectionUri(), parar: async () => void (await c.stop()) };
}
