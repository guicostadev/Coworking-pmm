/**
 * Dias úteis para prazos do regimento (ex.: recurso de 10 dias úteis, art. 24, § 14).
 * Datas civis em `AAAA-MM-DD`, sem fuso: o calendário é o do município.
 * Regra de contagem: o dia da intimação não conta; conta-se a partir do dia útil seguinte.
 */
const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

function paraData(iso: string): Date {
  const m = ISO.exec(iso);
  if (!m) throw new Error(`Data inválida: esperado AAAA-MM-DD, recebido "${iso}"`);
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  if (d.toISOString().slice(0, 10) !== iso) throw new Error(`Data inexistente: "${iso}"`);
  return d;
}

function paraIso(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** Dia útil = segunda a sexta que não esteja na lista de feriados e pontos facultativos. */
export function ehDiaUtil(iso: string, feriados: ReadonlySet<string>): boolean {
  const dia = paraData(iso).getUTCDay();
  return dia !== 0 && dia !== 6 && !feriados.has(iso);
}

/** Devolve a data do n-ésimo dia útil depois de `inicio` (n = 0 devolve o próprio `inicio`). */
export function somarDiasUteis(inicio: string, n: number, feriados: ReadonlySet<string>): string {
  if (!Number.isInteger(n) || n < 0) throw new Error('O prazo deve ser um inteiro não negativo');
  const d = paraData(inicio);
  let restantes = n;
  while (restantes > 0) {
    d.setUTCDate(d.getUTCDate() + 1);
    if (ehDiaUtil(paraIso(d), feriados)) restantes--;
  }
  return paraIso(d);
}
