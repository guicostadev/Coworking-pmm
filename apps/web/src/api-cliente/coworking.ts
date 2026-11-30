import type {
  EspacoEntrada,
  ExcecaoDataEntrada,
  FeriadoEntrada,
  NovaConfiguracao,
} from '@coworking/contratos';
import { chamarApi } from './index';

export interface Turno {
  diaSemana: number;
  nome: string;
  inicio: string;
  fim: string;
  exigeReserva: boolean;
}
export interface Excecao {
  id: string;
  espacoId: string | null;
  tipo: 'FECHADO' | 'HORARIO_ESPECIAL';
  inicio: string | null;
  fim: string | null;
  motivo: string;
}
export interface Funcionamento {
  data: string;
  vigenteDesde: string | null;
  turnos: Turno[];
  excecoes: Excecao[];
  feriado: { descricao: string; abrangencia: string } | null;
}
export interface Espaco {
  id: string;
  nome: string;
  capacidade: number;
  ativo: boolean;
}
export interface Feriado {
  id: string;
  data: string;
  descricao: string;
  abrangencia: FeriadoEntrada['abrangencia'];
}
interface Lista<T> {
  itens: T[];
  total: number;
  pagina: number;
}

export const funcionamentoEm = (data?: string) =>
  chamarApi<Funcionamento>(`/funcionamento${data ? `?data=${encodeURIComponent(data)}` : ''}`);
export const definirFuncionamento = (corpo: NovaConfiguracao) =>
  chamarApi<{ id: string; vigenteDesde: string }>('/funcionamento', {
    method: 'POST',
    body: JSON.stringify(corpo),
  });
export const criarExcecao = (corpo: ExcecaoDataEntrada) =>
  chamarApi<{ id: string }>('/excecoes-data', { method: 'POST', body: JSON.stringify(corpo) });

export const listarEspacos = () => chamarApi<Lista<Espaco>>('/espacos-trabalho');
export const criarEspaco = (corpo: EspacoEntrada) =>
  chamarApi<Espaco>('/espacos-trabalho', { method: 'POST', body: JSON.stringify(corpo) });
export const alterarEspaco = (id: string, corpo: EspacoEntrada) =>
  chamarApi<Espaco>(`/espacos-trabalho/${id}`, { method: 'PUT', body: JSON.stringify(corpo) });

export const listarFeriados = () => chamarApi<Lista<Feriado>>('/feriados');
export const criarFeriado = (corpo: FeriadoEntrada) =>
  chamarApi<Feriado>('/feriados', { method: 'POST', body: JSON.stringify(corpo) });
export const removerFeriado = (id: string) =>
  chamarApi<void>(`/feriados/${id}`, { method: 'DELETE' });

export const DIAS_DA_SEMANA = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
] as const;
