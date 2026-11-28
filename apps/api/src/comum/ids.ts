import { v7 } from 'uuid';

/** Identificador das tabelas: UUID v7 gerado pela aplicação (ordenável no tempo, portável). */
export function novoId(): string {
  return v7();
}
