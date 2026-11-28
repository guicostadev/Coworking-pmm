import { Injectable } from '@nestjs/common';
import { carregarChaves, cifrar, decifrar, hmacIndice, type Chaves } from './cripto.js';

/** Criptografia de campo para os módulos de domínio; as chaves vêm do ambiente na primeira vez. */
@Injectable()
export class CriptoService {
  private chaves?: Chaves;

  private k(): Chaves {
    return (this.chaves ??= carregarChaves());
  }

  cifrar(texto: string): Uint8Array<ArrayBuffer> {
    return new Uint8Array(cifrar(texto, this.k().cifra));
  }

  decifrar(dados: Uint8Array): string {
    return decifrar(Buffer.from(dados), this.k().cifra);
  }

  /** Índice cego (HMAC-SHA-256) do CPF já normalizado: unicidade e busca exata. */
  indiceDoCpf(cpf: string): string {
    return hmacIndice(cpf, this.k().hmac);
  }
}
