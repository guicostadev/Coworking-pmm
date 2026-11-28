import { expect } from 'vitest';
import type { Ambiente } from './ambiente.js';

/** Horário padrão de teste: seg–sex, Manhã 08–12 e Tarde 13–17 (4 h cada). */
export async function definirFuncionamento(
  agente: Awaited<ReturnType<Ambiente['entrar']>>,
  { tolerarExistente = false } = {},
) {
  const turnos = [1, 2, 3, 4, 5].flatMap((diaSemana) => [
    { diaSemana, nome: 'Manhã', inicio: '08:00', fim: '12:00', exigeReserva: false },
    { diaSemana, nome: 'Tarde', inicio: '13:00', fim: '17:00', exigeReserva: false },
  ]);
  const r = await agente.post('/api/v1/funcionamento').send({ vigenteDesde: '2020-01-01', turnos });
  if (!(tolerarExistente && r.status === 409)) expect(r.status).toBe(201);
}

export const editalValido = (programaId: string) => ({
  programaId,
  numero: '01',
  ano: 2026,
  link: 'https://exemplo.gov.br/edital-01',
  vigenciaInicio: '2026-01-01',
  vigenciaFim: '2026-12-31',
  vagasTotal: 10,
});

/** PNG mínimo válido para os testes de foto e de termo. */
export const PNG_DE_TESTE = Buffer.concat([
  Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex'),
  Buffer.alloc(64, 1),
]);

const CPFS_VALIDOS = [
  '52998224725',
  '11144477735',
  '39053344705',
  '16899535009',
  '86288366757',
  '71428793860',
];
/** CPFs válidos (dígito verificador correto) para os testes. */
export function cpfDeTeste(n: number): string {
  if (CPFS_VALIDOS[n]) return CPFS_VALIDOS[n]!;
  // Além dos fixos, gera CPFs válidos de forma determinística.
  const dv = (base: string) => {
    let soma = 0;
    for (let i = 0; i < base.length; i++) soma += Number(base[i]) * (base.length + 1 - i);
    const r = (soma * 10) % 11;
    return r === 10 ? 0 : r;
  };
  const base = String(100000000 + n * 7919).slice(0, 9);
  const d1 = dv(base);
  return `${base}${d1}${dv(`${base}${d1}`)}`;
}
