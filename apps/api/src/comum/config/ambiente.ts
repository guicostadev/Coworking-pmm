/** Variáveis de ambiente lidas em um só lugar. `APP_HOJE` só vale em homologação. */
export type Ambiente = 'producao' | 'homologacao' | 'desenvolvimento';

export function ambienteAtual(): Ambiente {
  const v = process.env.APP_AMBIENTE;
  return v === 'producao' || v === 'homologacao' ? v : 'desenvolvimento';
}

export function homologacaoOuDev(): boolean {
  return ambienteAtual() !== 'producao';
}

/** Data de hoje (UTC, AAAA-MM-DD). Em homologação pode ser simulada por `APP_HOJE`. */
export function hojeIso(agora: Date = new Date()): string {
  const simulada = process.env.APP_HOJE;
  if (simulada && homologacaoOuDev() && /^\d{4}-\d{2}-\d{2}$/.test(simulada)) return simulada;
  return agora.toISOString().slice(0, 10);
}
