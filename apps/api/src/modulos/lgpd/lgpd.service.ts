import type { NovaRequisicao } from '@coworking/contratos';
import { Injectable } from '@nestjs/common';
import { AuditoriaService } from '../../comum/auditoria/auditoria.service.js';
import { hojeIso } from '../../comum/config/ambiente.js';
import { CriptoService } from '../../comum/cripto/cripto.service.js';
import { ErroNegocio } from '../../comum/erros/erro-negocio.js';
import { novoId } from '../../comum/ids.js';
import { ehViolacaoDeUnicidade } from '../../comum/prisma/erros.js';
import { deData, paraData } from '../../comum/validacao.js';
import { LgpdRepository } from './lgpd.repository.js';
import { LgpdView, type ImagemView, type RequisicaoView } from './lgpd.view.js';

const naoEncontrada = () => new ErroNegocio(404, 'NAO_ENCONTRADO', 'Pessoa não encontrada.');
const iso = (d: Date | null | undefined) => (d ? deData(d) : null);

@Injectable()
export class LgpdService {
  constructor(
    private readonly repositorio: LgpdRepository,
    private readonly auditoria: AuditoriaService,
    private readonly cripto: CriptoService,
  ) {}

  // ───────── Autorização de imagem (FR-040) ─────────

  async imagemDaPessoa(pessoaId: string) {
    await this.exigirPessoa(pessoaId);
    const linhas = (await this.repositorio.imagens(pessoaId)).map((i) => ({
      ...LgpdView.imagem(i),
      aberta: i.vigente === true,
    }));
    return {
      vigente: linhas.find((l) => l.aberta) ?? null,
      historico: linhas.map(({ aberta: _aberta, ...resto }): ImagemView => resto),
    };
  }

  async autorizarImagem(pessoaId: string, data: string, servidorId: string): Promise<ImagemView> {
    await this.exigirPessoa(pessoaId);
    if (data > hojeIso()) {
      throw new ErroNegocio(
        400,
        'ENTRADA_INVALIDA',
        'A data não pode ser futura.',
        {},
        {
          data: 'A data não pode ser futura.',
        },
      );
    }
    const jaAutorizada = () =>
      new ErroNegocio(
        409,
        'IMAGEM_JA_AUTORIZADA',
        'A pessoa já tem uma autorização de imagem em aberto.',
      );
    try {
      return await this.auditoria.emTransacao(async (tx, auditar) => {
        if (await this.repositorio.imagemVigente(tx, pessoaId)) throw jaAutorizada();
        const linha = await this.repositorio.criarImagem(tx, {
          id: novoId(),
          pessoaId,
          autorizadaEm: paraData(data),
          servidorId,
        });
        await auditar({
          servidorId,
          acao: 'imagem.autorizar',
          entidade: 'pessoa',
          entidadeId: pessoaId,
          depois: { autorizadaEm: data },
        });
        return LgpdView.imagem(linha);
      });
    } catch (e) {
      // Dois pedidos ao mesmo tempo: o índice único deixa passar só um.
      if (ehViolacaoDeUnicidade(e)) throw jaAutorizada();
      throw e;
    }
  }

  async revogarImagem(pessoaId: string, servidorId: string): Promise<ImagemView> {
    await this.exigirPessoa(pessoaId);
    const hoje = hojeIso();
    return this.auditoria.emTransacao(async (tx, auditar) => {
      const aberta = await this.repositorio.imagemVigente(tx, pessoaId);
      if (!aberta) {
        throw new ErroNegocio(
          409,
          'IMAGEM_NAO_AUTORIZADA',
          'A pessoa não tem autorização de imagem em aberto.',
        );
      }
      const linha = await this.repositorio.revogarImagem(tx, aberta.id, paraData(hoje), servidorId);
      await auditar({
        servidorId,
        acao: 'imagem.revogar',
        entidade: 'pessoa',
        entidadeId: pessoaId,
        antes: { autorizadaEm: deData(aberta.autorizadaEm) },
        depois: { revogadaEm: hoje },
      });
      return LgpdView.imagem(linha);
    });
  }

  /** Lista de quem não autoriza imagem, para a equipe não fotografar nem divulgar. */
  async naoAutorizam(pagina: number, tamanho: number) {
    const { total, itens } = await this.repositorio.semImagem(pagina, tamanho);
    return {
      total,
      pagina,
      itens: itens.map((p) => ({
        id: p.id,
        nome: p.nomeSocial ?? p.nomeCompleto,
        perfil: p.perfil,
      })),
    };
  }

  // ───────── Requisições e exportação (FR-041) ─────────

  async registrarRequisicao(dados: NovaRequisicao, servidorId: string): Promise<RequisicaoView> {
    await this.exigirPessoa(dados.pessoaId);
    const duplicado = () =>
      new ErroNegocio(409, 'PROTOCOLO_DUPLICADO', 'Já existe uma requisição com esse protocolo.');
    if (await this.repositorio.porProtocolo(dados.protocolo)) throw duplicado();
    try {
      return await this.auditoria.emTransacao(async (tx, auditar) => {
        const r = await this.repositorio.criarRequisicao(tx, {
          id: novoId(),
          pessoaId: dados.pessoaId,
          tipo: dados.tipo,
          numeroProtocolo: dados.protocolo,
          solicitante: dados.solicitante,
          registradaPor: servidorId,
        });
        await auditar({
          servidorId,
          acao: 'requisicao_dados.registrar',
          entidade: 'pessoa',
          entidadeId: dados.pessoaId,
          depois: { requisicaoId: r.id, tipo: dados.tipo, protocolo: dados.protocolo },
        });
        return LgpdView.requisicao(r);
      });
    } catch (e) {
      if (ehViolacaoDeUnicidade(e)) throw duplicado();
      throw e;
    }
  }

  async requisicoesDaPessoa(pessoaId: string): Promise<RequisicaoView[]> {
    await this.exigirPessoa(pessoaId);
    return (await this.repositorio.requisicoesDaPessoa(pessoaId)).map(LgpdView.requisicao);
  }

  /**
   * Dados pessoais da pessoa em JSON legível por máquina. Só sai com uma requisição registrada
   * para ela, e cada exportação fica no log com o número da requisição.
   */
  async exportar(pessoaId: string, requisicaoId: string, servidorId: string) {
    const p = await this.repositorio.pessoaParaExportacao(pessoaId);
    if (!p) throw naoEncontrada();
    if (p.situacaoCadastro === 'ANONIMIZADO') {
      throw new ErroNegocio(
        409,
        'PESSOA_ANONIMIZADA',
        'Os dados desta pessoa já foram anonimizados.',
      );
    }
    const req = await this.repositorio.requisicao(requisicaoId);
    if (!req || req.pessoaId !== pessoaId) {
      throw new ErroNegocio(
        422,
        'REQUISICAO_INVALIDA',
        'Informe uma requisição registrada para esta pessoa.',
      );
    }

    const documento = {
      geradoEm: new Date().toISOString(),
      requisicao: {
        requisicaoId: req.id,
        protocolo: req.numeroProtocolo,
        tipo: req.tipo,
        solicitante: req.solicitante,
        registradaEm: req.registradaEm.toISOString(),
      },
      pessoa: {
        id: p.id,
        nomeCompleto: p.nomeCompleto,
        nomeSocial: p.nomeSocial,
        cpf: this.cripto.decifrar(p.cpfCifrado),
        nascimento: this.cripto.decifrar(p.nascimentoCifrado),
        telefone: this.cripto.decifrar(p.telefoneCifrado),
        email: p.email,
        perfil: p.perfil,
        projeto: { nome: p.projetoNome, descricao: p.projetoDescricao },
        situacaoCadastro: p.situacaoCadastro,
        temFoto: p.fotoId !== null,
        cadastradaEm: p.criadoEm.toISOString(),
      },
      termoResponsavel: p.termo
        ? {
            responsavelNome: p.termo.responsavelNome,
            parentesco: p.termo.parentesco,
            registradoEm: p.termo.registradoEm.toISOString(),
          }
        : null,
      autorizacaoImagem: p.imagens.map(LgpdView.imagem),
      vinculos: p.vinculos.map((v) => ({
        organizacaoId: v.organizacaoId,
        papel: v.papel,
        inicio: iso(v.inicio),
        fim: iso(v.fim),
      })),
      autorizacoes: p.autorizacoesTitular.map((a) => ({
        id: a.id,
        inicio: iso(a.inicio),
        fim: iso(a.fim),
        encerradaEm: iso(a.encerradaEm),
        motivoEncerramento: a.motivoEncerramento,
      })),
      indicacoes: p.indicacoes.map((i) => ({
        autorizacaoId: i.autorizacaoId,
        indicadaEm: i.indicadaEm.toISOString(),
        situacao: i.situacaoBase,
        decididaEm: i.decididaEm?.toISOString() ?? null,
        retiradaEm: iso(i.retiradaEm),
        autorizacaoInicio: iso(i.autorizacao.inicio),
        autorizacaoFim: iso(i.autorizacao.fim),
      })),
    };

    await this.auditoria.emTransacao(async (tx, auditar) => {
      await this.repositorio.marcarAtendida(tx, req.id);
      await auditar({
        servidorId,
        acao: 'dados.exportar',
        entidade: 'pessoa',
        entidadeId: pessoaId,
        depois: { requisicaoId: req.id, protocolo: req.numeroProtocolo, tipo: req.tipo },
      });
    });
    return documento;
  }

  private async exigirPessoa(id: string): Promise<void> {
    if (!(await this.repositorio.pessoa(id))) throw naoEncontrada();
  }
}
