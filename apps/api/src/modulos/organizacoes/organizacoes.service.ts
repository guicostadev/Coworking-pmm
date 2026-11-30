import {
  type AtualizarOrganizacao,
  type ConsultaBusca,
  type Desligamento,
  type NovaOrganizacao,
  type NovoVinculo,
  validarCnpj,
} from '@coworking/contratos';
import { Injectable } from '@nestjs/common';
import { AuditoriaService } from '../../comum/auditoria/auditoria.service.js';
import { montarTextoBusca, termosDeBusca } from '../../comum/busca/normalizar.js';
import { hojeIso } from '../../comum/config/ambiente.js';
import { ErroNegocio } from '../../comum/erros/erro-negocio.js';
import { ehViolacaoDeUnicidade } from '../../comum/prisma/erros.js';
import { deData } from '../../comum/validacao.js';
import { AutorizacoesService } from '../autorizacoes/autorizacoes.service.js';
import { PessoasService } from '../pessoas/pessoas.service.js';
import { OrganizacoesRepository } from './organizacoes.repository.js';
import { OrganizacoesView } from './organizacoes.view.js';

const naoEncontrada = () => new ErroNegocio(404, 'NAO_ENCONTRADO', 'Organização não encontrada.');

@Injectable()
export class OrganizacoesService {
  constructor(
    private readonly repositorio: OrganizacoesRepository,
    private readonly auditoria: AuditoriaService,
    private readonly pessoas: PessoasService,
    private readonly autorizacoes: AutorizacoesService,
  ) {}

  // ───────── Cadastro ─────────
  async criar(entrada: NovaOrganizacao, servidorId: string) {
    if (!validarCnpj(entrada.cnpj)) {
      throw new ErroNegocio(422, 'CNPJ_INVALIDO', 'O CNPJ informado não é válido.');
    }
    await this.conferirCnpjLivre(entrada.cnpj);
    const { cnpj, ...dados } = entrada;
    try {
      return await this.auditoria.emTransacao(async (tx, auditar) => {
        const o = await this.repositorio.criar(
          cnpj,
          { ...dados, textoBusca: this.textoBusca({ ...dados, cnpj }) },
          servidorId,
          tx,
        );
        const view = OrganizacoesView.completa(o, hojeIso());
        await auditar({
          servidorId,
          acao: 'organizacao.criar',
          entidade: 'organizacao',
          entidadeId: o.id,
          depois: view,
        });
        return view;
      });
    } catch (e) {
      if (ehViolacaoDeUnicidade(e)) await this.conferirCnpjLivre(cnpj);
      throw e;
    }
  }

  async atualizar(id: string, mudancas: AtualizarOrganizacao, servidorId: string) {
    const antes = await this.repositorio.porId(id);
    if (!antes) throw naoEncontrada();
    const hoje = hojeIso();
    const novo = {
      razaoSocial: mudancas.razaoSocial ?? antes.razaoSocial,
      nomeFantasia:
        'nomeFantasia' in mudancas ? (mudancas.nomeFantasia ?? null) : antes.nomeFantasia,
      projetoNome: 'projetoNome' in mudancas ? (mudancas.projetoNome ?? null) : antes.projetoNome,
    };
    return this.auditoria.emTransacao(async (tx, auditar) => {
      const depois = await this.repositorio.atualizar(
        id,
        {
          ...mudancas,
          textoBusca: this.textoBusca({ ...novo, cnpj: antes.cnpj }),
        },
        servidorId,
        tx,
      );
      const view = OrganizacoesView.completa(depois, hoje);
      await auditar({
        servidorId,
        acao: 'organizacao.alterar',
        entidade: 'organizacao',
        entidadeId: id,
        antes: OrganizacoesView.completa(antes, hoje),
        depois: view,
      });
      return view;
    });
  }

  private textoBusca(o: {
    razaoSocial: string;
    nomeFantasia?: string | null;
    projetoNome?: string | null;
    cnpj: string;
  }): string {
    return montarTextoBusca(o.razaoSocial, o.nomeFantasia, o.cnpj, o.projetoNome);
  }

  private async conferirCnpjLivre(cnpj: string): Promise<void> {
    const existente = await this.repositorio.porCnpj(cnpj);
    if (existente) {
      throw new ErroNegocio(
        409,
        'CNPJ_JA_CADASTRADO',
        'Já existe uma organização com este CNPJ. Abra o cadastro existente.',
        { organizacaoId: existente.id },
      );
    }
  }

  // ───────── Consulta ─────────
  async listar(consulta: ConsultaBusca) {
    const { itens, total } = await this.repositorio.listar({
      termos: termosDeBusca(consulta.busca),
      pagina: consulta.pagina,
      tamanho: consulta.tamanho,
    });
    return OrganizacoesView.lista(itens, total, consulta.pagina, hojeIso());
  }

  async obter(
    id: string,
    fichaCompleta: boolean,
    podeVerFichaCompleta: boolean,
    servidorId: string,
  ) {
    const hoje = hojeIso();
    if (!fichaCompleta) {
      const o = await this.repositorio.porId(id);
      if (!o) throw naoEncontrada();
      return OrganizacoesView.resumo(o, hoje, await this.autorizacoes.historicoDaOrganizacao(id));
    }
    if (!podeVerFichaCompleta) {
      throw new ErroNegocio(
        403,
        'SEM_PERMISSAO',
        'Você não tem permissão para ver a ficha completa.',
      );
    }
    const historico = await this.autorizacoes.historicoDaOrganizacao(id);
    return this.auditoria.emTransacao(async (tx, auditar) => {
      const o = await this.repositorio.porId(id, tx);
      if (!o) throw naoEncontrada();
      await auditar({
        servidorId,
        acao: 'organizacao.ver_ficha_completa',
        entidade: 'organizacao',
        entidadeId: id,
      });
      return OrganizacoesView.completa(o, hoje, historico);
    });
  }

  /** Para outros módulos: a organização precisa existir. */
  async garantirExiste(id: string): Promise<void> {
    if (!(await this.repositorio.porId(id))) throw naoEncontrada();
  }

  /** Para outros módulos: a pessoa tem vínculo em vigor com a organização na data. */
  async pessoaVinculada(organizacaoId: string, pessoaId: string, data: string): Promise<boolean> {
    return (await this.repositorio.vinculoVigente(organizacaoId, pessoaId, data)) !== null;
  }

  // ───────── Vínculos (FR-009) ─────────
  async vincular(organizacaoId: string, entrada: NovoVinculo, servidorId: string) {
    if (!(await this.repositorio.porId(organizacaoId))) throw naoEncontrada();
    await this.pessoas.garantirExiste(entrada.pessoaId);
    const inicio = entrada.data ?? hojeIso();
    return this.auditoria.emTransacao(async (tx, auditar) => {
      if (await this.repositorio.vinculoAtivo(organizacaoId, entrada.pessoaId, tx)) {
        throw new ErroNegocio(
          409,
          'JA_VINCULADA',
          'A pessoa já está vinculada a esta organização.',
        );
      }
      const v = await this.repositorio.criarVinculo(
        { organizacaoId, pessoaId: entrada.pessoaId, papel: entrada.papel, inicio },
        servidorId,
        tx,
      );
      const view = { id: v.id, pessoaId: v.pessoaId, papel: v.papel, inicio, fim: null };
      await auditar({
        servidorId,
        acao: 'vinculo.criar',
        entidade: 'vinculo_organizacao',
        entidadeId: v.id,
        depois: { organizacaoId, ...view },
      });
      return view;
    });
  }

  /**
   * Preenche a data de fim do vínculo e retira, na mesma transação e na mesma data, as indicações
   * da pessoa nas autorizações da organização (FR-009).
   */
  async desligar(
    organizacaoId: string,
    vinculoId: string,
    entrada: Desligamento,
    servidorId: string,
  ) {
    const fim = entrada.data ?? hojeIso();
    return this.auditoria.emTransacao(async (tx, auditar) => {
      const v = await this.repositorio.vinculoDaOrganizacao(vinculoId, organizacaoId, tx);
      if (!v) throw new ErroNegocio(404, 'NAO_ENCONTRADO', 'Vínculo não encontrado.');
      if (v.fim) throw new ErroNegocio(409, 'VINCULO_ENCERRADO', 'O vínculo já foi encerrado.');
      if (fim < deData(v.inicio)) {
        throw new ErroNegocio(
          422,
          'VIGENCIA_INVALIDA',
          'O desligamento não pode ser antes do início.',
        );
      }
      await this.repositorio.encerrarVinculo(vinculoId, fim, servidorId, tx);
      await this.autorizacoes.retirarPorDesligamento(
        organizacaoId,
        v.pessoaId,
        fim,
        servidorId,
        tx,
        auditar,
      );
      const view = {
        id: v.id,
        pessoaId: v.pessoaId,
        papel: v.papel,
        inicio: deData(v.inicio),
        fim,
      };
      await auditar({
        servidorId,
        acao: 'vinculo.desligar',
        entidade: 'vinculo_organizacao',
        entidadeId: v.id,
        antes: { ...view, fim: null },
        depois: { organizacaoId, ...view },
      });
      return view;
    });
  }
}
