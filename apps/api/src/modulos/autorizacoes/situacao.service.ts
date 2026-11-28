import { Injectable } from '@nestjs/common';
import { hojeIso } from '../../comum/config/ambiente.js';
import { deData } from '../../comum/validacao.js';
import { EditaisService } from '../editais/editais.service.js';
import { PessoasService } from '../pessoas/pessoas.service.js';
import { AutorizacoesRepository } from './autorizacoes.repository.js';
import { type Situacao, calcularSituacao } from './situacao.js';

/** Quanto mais alto, mais relevante para quem consulta: liberada, em andamento, depois o resto. */
function relevancia(s: Situacao): number {
  if (s.liberado) return 3;
  const emAndamento = [
    'AGUARDANDO_APROVACAO',
    'AGUARDANDO_ACEITE',
    'AGUARDANDO_APROVACAO_GESTOR',
    'AGUARDANDO_INICIO',
    'SUSPENSA',
  ];
  return emAndamento.includes(s.situacao) ? 2 : 1;
}

@Injectable()
export class SituacaoService {
  constructor(
    private readonly repositorio: AutorizacoesRepository,
    private readonly editais: EditaisService,
    private readonly pessoas: PessoasService,
  ) {}

  /** Situação de acesso de uma pessoa, calculada na hora (nada fica desatualizado). */
  async porPessoa(pessoaId: string) {
    const hoje = hojeIso();
    const [pessoa, indicacoes, docs] = await Promise.all([
      this.pessoas.resumoParaSituacao(pessoaId),
      this.repositorio.indicacoesParaSituacao(pessoaId),
      this.editais.vigentes(hoje),
    ]);
    const vigentes =
      docs.REGIMENTO && docs.TERMO_AUTORIZACAO
        ? { regimentoId: docs.REGIMENTO.id, termoId: docs.TERMO_AUTORIZACAO.id }
        : null;

    const calculadas = indicacoes.map((i) => ({
      i,
      situacao: calcularSituacao({
        hoje,
        situacaoCadastro: pessoa.situacaoCadastroValor,
        indicacao: {
          situacaoBase: i.situacaoBase,
          retiradaEm: i.retiradaEm ? deData(i.retiradaEm) : null,
        },
        autorizacao: {
          inicio: deData(i.autorizacao.inicio),
          fim: deData(i.autorizacao.fim),
          encerradaEm: i.autorizacao.encerradaEm ? deData(i.autorizacao.encerradaEm) : null,
        },
        aceites: i.aceites.map((a) => ({
          situacao: a.situacao,
          regimentoId: a.regimentoId,
          termoId: a.termoId,
        })),
        vigentes,
        // Decisões administrativas entram com a US5.
        decisoes: [],
      }),
    }));
    calculadas.sort(
      (a, b) =>
        relevancia(b.situacao) - relevancia(a.situacao) ||
        deData(b.i.autorizacao.fim).localeCompare(deData(a.i.autorizacao.fim)),
    );
    const escolhida = calculadas[0];
    const semIndicacao = calcularSituacao({
      hoje,
      situacaoCadastro: pessoa.situacaoCadastroValor,
      indicacao: null,
      autorizacao: { inicio: hoje, fim: hoje, encerradaEm: null },
      aceites: [],
      vigentes,
      decisoes: [],
    });
    const situacao = escolhida?.situacao ?? semIndicacao;
    const a = escolhida?.i.autorizacao;

    return {
      pessoa: {
        id: pessoa.id,
        nome: pessoa.nome,
        cpfMascarado: pessoa.cpfMascarado,
        perfil: pessoa.perfil,
      },
      foto: pessoa.temFoto ? `/api/v1/pessoas/${pessoa.id}/foto` : null,
      ...situacao,
      autorizacaoId: a?.id ?? null,
      modalidade: a?.modalidade ? { id: a.modalidade.id, nome: a.modalidade.nome } : null,
      acao: a?.acao ? { id: a.acao.id, nome: a.acao.nome } : null,
      turnos: a?.modalidade ? a.modalidade.turnos.map((t) => t.nomeTurno).sort() : [],
      horarios: a?.acao
        ? a.acao.horarios
            .map((h) => ({ diaSemana: h.diaSemana, turno: h.nomeTurno }))
            .sort((x, y) => x.diaSemana - y.diaSemana || x.turno.localeCompare(y.turno))
        : [],
      vigencia: a ? { inicio: deData(a.inicio), fim: deData(a.fim) } : null,
    };
  }

  async porCpf(cpf: string) {
    return this.porPessoa(await this.pessoas.idPorCpf(cpf));
  }
}
