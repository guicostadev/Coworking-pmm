import { deData } from '../../comum/validacao.js';

/** Camada de apresentação (View) do módulo: define exatamente o que a API devolve. */

interface TurnoModelo {
  diaSemana: number;
  nome: string;
  inicio: string;
  fim: string;
  exigeReserva: boolean;
}
interface ConfiguracaoModelo {
  vigenteDesde: Date;
  turnos: TurnoModelo[];
}
interface ExcecaoModelo {
  id: string;
  espacoId: string | null;
  tipo: string;
  inicio: string | null;
  fim: string | null;
  motivo: string;
}
interface FeriadoModelo {
  id: string;
  data: Date;
  descricao: string;
  abrangencia: string;
}
interface EspacoModelo {
  id: string;
  nome: string;
  capacidade: number;
  ativo: boolean;
}

export const CoworkingView = {
  espaco: (e: EspacoModelo) => ({
    id: e.id,
    nome: e.nome,
    capacidade: e.capacidade,
    ativo: e.ativo,
  }),

  espacos: (itens: EspacoModelo[]) => ({
    itens: itens.map((e) => CoworkingView.espaco(e)),
    total: itens.length,
    pagina: 1,
  }),

  feriado: (f: FeriadoModelo) => ({
    id: f.id,
    data: deData(f.data),
    descricao: f.descricao,
    abrangencia: f.abrangencia,
  }),

  feriados: (itens: FeriadoModelo[]) => ({
    itens: itens.map((f) => CoworkingView.feriado(f)),
    total: itens.length,
    pagina: 1,
  }),

  funcionamento: (
    data: string,
    conf: ConfiguracaoModelo | null,
    excecoes: ExcecaoModelo[],
    feriado: Pick<FeriadoModelo, 'descricao' | 'abrangencia'> | null,
  ) => ({
    data,
    vigenteDesde: conf ? deData(conf.vigenteDesde) : null,
    turnos: (conf?.turnos ?? [])
      .map((t) => ({
        diaSemana: t.diaSemana,
        nome: t.nome,
        inicio: t.inicio,
        fim: t.fim,
        exigeReserva: t.exigeReserva,
      }))
      .sort((a, b) => a.diaSemana - b.diaSemana || a.inicio.localeCompare(b.inicio)),
    excecoes: excecoes.map((e) => ({
      id: e.id,
      espacoId: e.espacoId,
      tipo: e.tipo,
      inicio: e.inicio,
      fim: e.fim,
      motivo: e.motivo,
    })),
    feriado: feriado ? { descricao: feriado.descricao, abrangencia: feriado.abrangencia } : null,
  }),

  configuracaoCriada: (id: string, vigenteDesde: string) => ({ id, vigenteDesde }),
  excecaoCriada: (id: string) => ({ id }),
};
