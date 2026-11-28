import { fileTypeFromBuffer } from 'file-type';
import { ErroNegocio } from '../erros/erro-negocio.js';

export const LIMITE_IMAGEM_BYTES = 5 * 1024 * 1024;

const PERMITIDOS: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png' };

/** Confere pelo conteúdo (não pelo nome nem pelo tipo declarado) se é JPEG/PNG de até 5 MB. */
export async function validarImagem(
  conteudo: Buffer,
): Promise<{ tipoMime: string; extensao: string }> {
  if (conteudo.length > LIMITE_IMAGEM_BYTES) {
    throw new ErroNegocio(413, 'ARQUIVO_MUITO_GRANDE', 'A imagem deve ter no máximo 5 MB.');
  }
  const tipo = conteudo.length ? await fileTypeFromBuffer(conteudo) : undefined;
  const extensao = tipo ? PERMITIDOS[tipo.mime] : undefined;
  if (!tipo || !extensao) {
    throw new ErroNegocio(400, 'ARQUIVO_TIPO_INVALIDO', 'Envie uma imagem JPEG ou PNG.');
  }
  return { tipoMime: tipo.mime, extensao };
}
