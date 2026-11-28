import type { Ambiente } from './ambiente.js';

/** Horário padrão de teste: seg–sex, Manhã 08–12 e Tarde 13–17 (4 h cada). */
export async function definirFuncionamento(agente: Awaited<ReturnType<Ambiente['entrar']>>) {
  const turnos = [1, 2, 3, 4, 5].flatMap((diaSemana) => [
    { diaSemana, nome: 'Manhã', inicio: '08:00', fim: '12:00', exigeReserva: false },
    { diaSemana, nome: 'Tarde', inicio: '13:00', fim: '17:00', exigeReserva: false },
  ]);
  await agente
    .post('/api/v1/funcionamento')
    .send({ vigenteDesde: '2020-01-01', turnos })
    .expect(201);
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
