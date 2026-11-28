export interface ResultadoLimite {
  permitido: boolean;
  /** Segundos até a janela liberar (só quando `permitido` é falso). */
  segundos: number;
}

interface Opcoes {
  max: number;
  janelaMs: number;
  relogio?: () => number;
}

/**
 * Contador por chave em janela fixa, na memória do processo. Serve de segunda barreira do login
 * (a primeira é o bloqueio da conta); com várias instâncias da API o limite vale por instância,
 * e o proxy reverso pode reforçar. Chaves vencidas são descartadas a cada consulta.
 */
export class LimitadorDeJanela {
  private readonly contagens = new Map<string, { inicio: number; total: number }>();
  private readonly relogio: () => number;

  constructor(private readonly opcoes: Opcoes) {
    this.relogio = opcoes.relogio ?? Date.now;
  }

  tentar(chave: string): ResultadoLimite {
    const agora = this.relogio();
    this.descartarVencidas(agora);
    const atual = this.contagens.get(chave);
    if (!atual) {
      this.contagens.set(chave, { inicio: agora, total: 1 });
      return { permitido: true, segundos: 0 };
    }
    if (atual.total < this.opcoes.max) {
      atual.total += 1;
      return { permitido: true, segundos: 0 };
    }
    const restante = atual.inicio + this.opcoes.janelaMs - agora;
    return { permitido: false, segundos: Math.max(1, Math.ceil(restante / 1000)) };
  }

  tamanho(): number {
    return this.contagens.size;
  }

  private descartarVencidas(agora: number): void {
    for (const [chave, v] of this.contagens) {
      if (agora - v.inicio > this.opcoes.janelaMs) this.contagens.delete(chave);
    }
  }
}
