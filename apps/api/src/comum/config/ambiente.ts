/** Variáveis de ambiente lidas em um só lugar. `APP_HOJE` só vale em homologação. */
export type Ambiente = 'producao' | 'homologacao' | 'desenvolvimento';

export function ambienteAtual(): Ambiente {
  const v = process.env.APP_AMBIENTE;
  return v === 'producao' || v === 'homologacao' ? v : 'desenvolvimento';
}

export function homologacaoOuDev(): boolean {
  return ambienteAtual() !== 'producao';
}

/** Fuso do espaço: as mudanças por data acontecem à meia-noite daqui (FR-021). */
export const FUSO_DO_ESPACO = 'America/Sao_Paulo';

const FORMATO_DATA = new Intl.DateTimeFormat('en-CA', {
  timeZone: FUSO_DO_ESPACO,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/**
 * Data civil de hoje no fuso do espaço (AAAA-MM-DD), e não em UTC: às 22h em Maringá já é o dia
 * seguinte em UTC. Em homologação pode ser simulada por `APP_HOJE`.
 */
export function hojeIso(agora: Date = new Date()): string {
  const simulada = process.env.APP_HOJE;
  if (simulada && homologacaoOuDev() && /^\d{4}-\d{2}-\d{2}$/.test(simulada)) return simulada;
  return FORMATO_DATA.format(agora);
}
