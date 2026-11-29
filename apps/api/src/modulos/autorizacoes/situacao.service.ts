import { Injectable } from '@nestjs/common';
import { hojeIso } from '../../comum/config/ambiente.js';
import { deData } from '../../comum/validacao.js';
import { EditaisService } from '../editais/editais.service.js';
import { PessoasService } from '../pessoas/pessoas.service.js';
import { AutorizacoesRepository } from './autorizacoes.repository.js';
import { escolherSituacao } from './situacao-pessoa.js';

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

    const { situacao, escolhida } = escolherSituacao({
      hoje,
      situacaoCadastro: pessoa.situacaoCadastroValor,
      indicacoes,
      vigentes,
    });
    const a = escolhida?.autorizacao;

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
