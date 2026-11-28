import { createCipheriv, createDecipheriv, createHmac, randomBytes } from 'node:crypto';

/**
 * Criptografia de campo (research R9): AES-256-GCM para CPF, nascimento e telefone;
 * HMAC-SHA-256 como índice cego do CPF (unicidade e busca exata). Feita na API, então
 * funciona igual em MySQL e PostgreSQL. Nunca registrar valores ou chaves em log.
 */
const TAM_IV = 12;
const TAM_TAG = 16;
const TAM_CHAVE = 32;

export interface Chaves {
  cifra: Buffer;
  hmac: Buffer;
}

function exigirChave(chave: Buffer): void {
  if (chave.length !== TAM_CHAVE) throw new Error('A chave deve ter 32 bytes');
}

/** Formato guardado no banco: IV (12) | tag de autenticação (16) | texto cifrado. */
export function cifrar(texto: string, chave: Buffer): Buffer {
  exigirChave(chave);
  const iv = randomBytes(TAM_IV);
  const cipher = createCipheriv('aes-256-gcm', chave, iv);
  const corpo = Buffer.concat([cipher.update(texto, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), corpo]);
}

export function decifrar(dados: Buffer, chave: Buffer): string {
  exigirChave(chave);
  if (dados.length < TAM_IV + TAM_TAG) throw new Error('Dado cifrado inválido');
  const iv = dados.subarray(0, TAM_IV);
  const tag = dados.subarray(TAM_IV, TAM_IV + TAM_TAG);
  const corpo = dados.subarray(TAM_IV + TAM_TAG);
  const decipher = createDecipheriv('aes-256-gcm', chave, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(corpo), decipher.final()]).toString('utf8');
}

/** Índice cego: mesmo valor e mesma chave dão o mesmo resultado (64 caracteres hexadecimais). */
export function hmacIndice(valor: string, chave: Buffer): string {
  exigirChave(chave);
  return createHmac('sha256', chave).update(valor, 'utf8').digest('hex');
}

/** Dígitos 4 a 9 do CPF, guardados à parte para montar a máscara sem decifrar. */
export function meioDoCpf(cpf: string): string {
  return cpf.slice(3, 9);
}

export function mascararCpf(meio: string): string {
  return `***.${meio.slice(0, 3)}.${meio.slice(3, 6)}-**`;
}

function lerChave(env: NodeJS.ProcessEnv, nome: string): Buffer {
  const valor = env[nome];
  if (!valor) throw new Error(`Variável ${nome} ausente`);
  const chave = Buffer.from(valor, 'base64');
  // A mensagem não inclui o valor: segredos nunca vão para logs.
  if (chave.length !== TAM_CHAVE) throw new Error(`${nome} deve ter 32 bytes em base64`);
  return chave;
}

/** Lê `CHAVE_CIFRA` e `CHAVE_HMAC` (32 bytes em base64), vindas de segredos do orquestrador. */
export function carregarChaves(env: NodeJS.ProcessEnv = process.env): Chaves {
  return { cifra: lerChave(env, 'CHAVE_CIFRA'), hmac: lerChave(env, 'CHAVE_HMAC') };
}
