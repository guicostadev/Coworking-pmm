import { minutosDe, type TurnoEntrada } from '@coworking/contratos';

/** Confere os turnos de uma configuração; devolve o código do erro ou `null` se estiver tudo certo. */
export function validarTurnos(
  turnos: readonly TurnoEntrada[],
): 'FIM_ANTES_INICIO' | 'TURNOS_SOBREPOSTOS' | null {
  if (turnos.some((t) => minutosDe(t.fim) <= minutosDe(t.inicio))) return 'FIM_ANTES_INICIO';
  const porDia = new Map<number, TurnoEntrada[]>();
  for (const t of turnos) porDia.set(t.diaSemana, [...(porDia.get(t.diaSemana) ?? []), t]);
  for (const doDia of porDia.values()) {
    const ordenados = [...doDia].sort((a, b) => minutosDe(a.inicio) - minutosDe(b.inicio));
    for (let i = 1; i < ordenados.length; i++) {
      if (minutosDe(ordenados[i]!.inicio) < minutosDe(ordenados[i - 1]!.fim)) {
        return 'TURNOS_SOBREPOSTOS';
      }
    }
  }
  return null;
}

/** A carga semanal (minutos) cabe na soma dos turnos escolhidos (por nome) ao longo da semana? */
export function cargaCabeNosTurnos(
  cargaSemanalMin: number,
  nomesTurnos: readonly string[],
  turnosDoFuncionamento: readonly TurnoEntrada[],
): boolean {
  const escolhidos = turnosDoFuncionamento.filter((t) => nomesTurnos.includes(t.nome));
  const total = escolhidos.reduce((s, t) => s + minutosDe(t.fim) - minutosDe(t.inicio), 0);
  return total > 0 && cargaSemanalMin <= total;
}
