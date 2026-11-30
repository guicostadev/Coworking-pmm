import type { FeriadoEntrada } from '@coworking/contratos';

export const ABRANGENCIAS: Record<FeriadoEntrada['abrangencia'], string> = {
  NACIONAL: 'Nacional',
  ESTADUAL: 'Estadual',
  MUNICIPAL: 'Municipal',
  PONTO_FACULTATIVO: 'Ponto facultativo',
};
