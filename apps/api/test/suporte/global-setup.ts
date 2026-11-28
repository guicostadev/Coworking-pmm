import { readFileSync } from 'node:fs';
import type { TestProject } from 'vitest/node';
import { gerarGrants, tabelasDoSchema } from '../../scripts/gerar-grants.mjs';
import { iniciarBanco, type BancoDeTeste } from './bancos.js';
import { aplicarSchema } from './schema.js';

declare module 'vitest' {
  export interface ProvidedContext {
    bancoUrl: string;
    bancoTipo: 'mysql' | 'postgres';
    /** URL de um usuário que só pode inserir e consultar `registro_auditoria` (FR-039). */
    bancoUrlRestrita: string;
  }
}

let banco: BancoDeTeste | undefined;

/** Sobe UM banco para toda a suíte de integração e aplica o schema uma vez. */
export async function setup(project: TestProject): Promise<void> {
  banco = await iniciarBanco();
  if (banco.novo) aplicarSchema(banco.tipo, banco.url);
  const restrita = await criarUsuarioRestrito(banco);
  project.provide('bancoUrl', banco.url);
  project.provide('bancoUrlRestrita', restrita);
  project.provide('bancoTipo', banco.tipo);
}

export async function teardown(): Promise<void> {
  await banco?.parar();
}

const USUARIO_RESTRITO = 'app_teste';
const SENHA_RESTRITA = 'app-teste-senha';

/** Cria o usuário da aplicação como em produção: auditoria sem UPDATE nem DELETE. */
async function criarUsuarioRestrito(banco: BancoDeTeste): Promise<string> {
  const url = new URL(banco.url);
  const nomeBanco = url.pathname.replace('/', '');
  const tabelas = tabelasDoSchema(
    readFileSync(new URL('../../prisma/schema.prisma', import.meta.url), 'utf8'),
  );
  if (banco.tipo === 'mysql') await banco.admin(`DROP USER IF EXISTS '${USUARIO_RESTRITO}'@'%'`);
  const comandos = gerarGrants({
    dialeto: banco.tipo,
    usuario: USUARIO_RESTRITO,
    senha: SENHA_RESTRITA,
    banco: nomeBanco,
    tabelas,
  });
  for (const sql of comandos) await banco.admin(sql);
  // MySQL 8.4 autentica por caching_sha2_password: o primeiro login de um usuário novo, sem TLS,
  // precisa buscar a chave pública do servidor. Em produção, prefira TLS na conexão com o banco.
  if (banco.tipo === 'mysql') url.searchParams.set('allowPublicKeyRetrieval', 'true');
  url.username = USUARIO_RESTRITO;
  url.password = SENHA_RESTRITA;
  return url.toString();
}
