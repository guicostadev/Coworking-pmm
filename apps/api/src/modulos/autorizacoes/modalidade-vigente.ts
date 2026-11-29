/**
 * Modalidade em vigor numa data (FR-024). A autorização guarda a modalidade de origem; cada
 * revisão vale a partir de `efeitoEm`. Função pura: o histórico das duas modalidades fica nas
 * revisões, e a resposta não depende de rotina agendada.
 */
export interface RevisaoDatada {
  efeitoEm: string;
  modalidadeAnteriorId: string;
  modalidadeNovaId: string;
}

/** Modalidade de origem: a anterior da primeira revisão, ou a gravada na autorização. */
export function modalidadeDeOrigem(
  modalidadeIdGravada: string | null,
  revisoesOrdenadas: RevisaoDatada[],
): string | null {
  return revisoesOrdenadas[0]?.modalidadeAnteriorId ?? modalidadeIdGravada;
}

/** `revisoesOrdenadas` vem em ordem crescente de `efeitoEm`. */
export function modalidadeEm(
  modalidadeIdGravada: string | null,
  revisoesOrdenadas: RevisaoDatada[],
  data: string,
): string | null {
  let atual = modalidadeDeOrigem(modalidadeIdGravada, revisoesOrdenadas);
  for (const r of revisoesOrdenadas) {
    if (r.efeitoEm <= data) atual = r.modalidadeNovaId;
  }
  return atual;
}
