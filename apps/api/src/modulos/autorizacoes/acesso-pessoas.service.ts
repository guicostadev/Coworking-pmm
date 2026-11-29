import { Injectable } from '@nestjs/common';
import { AcessoPessoas, type SituacaoAcessoResumo } from '../pessoas/acesso-pessoas.js';
import { EditaisService } from '../editais/editais.service.js';
import { AutorizacoesRepository } from './autorizacoes.repository.js';
import { escolherSituacao, historicoDeDecisoes } from './situacao-pessoa.js';

/**
 * Situação de acesso de várias pessoas de uma vez, para a busca (FR-012). Usa a mesma regra da
 * consulta da recepção (`escolherSituacao`), então a lista e a ficha nunca discordam.
 */
@Injectable()
export class AcessoPessoasService extends AcessoPessoas {
  constructor(
    private readonly repositorio: AutorizacoesRepository,
    private readonly editais: EditaisService,
  ) {
    super();
  }

  async situacoes(ids: string[], hoje: string): Promise<Map<string, SituacaoAcessoResumo>> {
    const resultado = new Map<string, SituacaoAcessoResumo>();
    if (ids.length === 0) return resultado;
    const [cadastros, indicacoes, docs] = await Promise.all([
      this.repositorio.cadastroDasPessoas(ids),
      this.repositorio.indicacoesDasPessoas(ids),
      this.editais.vigentes(hoje),
    ]);
    const vigentes =
      docs.REGIMENTO && docs.TERMO_AUTORIZACAO
        ? { regimentoId: docs.REGIMENTO.id, termoId: docs.TERMO_AUTORIZACAO.id }
        : null;
    const porPessoa = new Map<string, typeof indicacoes>();
    for (const i of indicacoes) {
      const lista = porPessoa.get(i.pessoaId);
      if (lista) lista.push(i);
      else porPessoa.set(i.pessoaId, [i]);
    }
    for (const c of cadastros) {
      const indicacoesDaPessoa = porPessoa.get(c.id) ?? [];
      const { situacao } = escolherSituacao({
        hoje,
        situacaoCadastro: c.situacaoCadastro,
        indicacoes: indicacoesDaPessoa,
        vigentes,
      });
      resultado.set(c.id, {
        codigo: situacao.situacao,
        rotulo: situacao.liberado ? situacao.rotulo : situacao.motivo,
        liberado: situacao.liberado,
        aceiteAtualizar: situacao.aceiteAtualizar,
        historico: historicoDeDecisoes(indicacoesDaPessoa),
      });
    }
    return resultado;
  }
}
