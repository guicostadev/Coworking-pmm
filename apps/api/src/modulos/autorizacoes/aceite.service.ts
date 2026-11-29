import { createHash, randomInt, timingSafeEqual } from 'node:crypto';
import type { ConfirmacaoAceiteTerminal, DecisaoAceite } from '@coworking/contratos';
import { Injectable } from '@nestjs/common';
import { AuditoriaService } from '../../comum/auditoria/auditoria.service.js';
import { hojeIso } from '../../comum/config/ambiente.js';
import { novoId } from '../../comum/ids.js';
import { ErroNegocio } from '../../comum/erros/erro-negocio.js';
import { CanalNotificacao } from '../../comum/notificacoes/canal-notificacao.js';
import { deData } from '../../comum/validacao.js';
import { EditaisService } from '../editais/editais.service.js';
import { PessoasService } from '../pessoas/pessoas.service.js';
import { AceiteRepository } from './aceite.repository.js';
import { AceiteView } from './aceite.view.js';
import { AutorizacoesRepository } from './autorizacoes.repository.js';

const VALIDADE_CODIGO_MS = 10 * 60 * 1000;
const MAX_TENTATIVAS = 5;
const FORMATO_SEI = /^\d[\d./-]{5,29}$/;

const naoEncontrada = (o: string) => new ErroNegocio(404, 'NAO_ENCONTRADO', `${o} não encontrada.`);

/** Hash do código preso ao registro: o mesmo número em outro pedido gera outro hash. */
const hashDoCodigo = (id: string, codigo: string) =>
  createHash('sha256').update(`${id}:${codigo}`).digest('hex');

const igual = (a: string, b: string) => {
  const x = Buffer.from(a, 'hex');
  const y = Buffer.from(b, 'hex');
  return x.length === y.length && timingSafeEqual(x, y);
};

/** Aceite do Regimento e do Termo vigentes (FR-020): eletrônico no terminal ou via SEI. */
@Injectable()
export class AceiteService {
  constructor(
    private readonly repositorio: AceiteRepository,
    private readonly autorizacoes: AutorizacoesRepository,
    private readonly auditoria: AuditoriaService,
    private readonly editais: EditaisService,
    private readonly pessoas: PessoasService,
    private readonly canal: CanalNotificacao,
  ) {}

  // ───────── Aceite eletrônico no terminal ─────────
  async iniciarTerminal(indicacaoId: string, servidorId: string) {
    const hoje = hojeIso();
    const { indicacao, docs } = await this.contexto(indicacaoId, hoje);
    await this.garantirSemAceite(indicacaoId, docs);
    const pessoa = await this.pessoas.paraAceite(indicacao.pessoaId, hoje);

    const codigo = String(randomInt(0, 1_000_000)).padStart(6, '0');
    const expiraEm = new Date(Date.now() + VALIDADE_CODIGO_MS);
    const registro = await this.auditoria.emTransacao(async (tx, auditar) => {
      await this.repositorio.invalidarCodigos(pessoa.email, tx);
      const id = novoId();
      const r = await this.repositorio.criarCodigo(
        { id, emailDestino: pessoa.email, codigoHash: hashDoCodigo(id, codigo), expiraEm },
        tx,
      );
      await auditar({
        servidorId,
        acao: 'aceite.iniciar',
        entidade: 'indicacao',
        entidadeId: indicacaoId,
        depois: { finalidade: 'ACEITE_TERMINAL', expiraEm: r.expiraEm.toISOString() },
      });
      return r;
    });

    try {
      await this.canal.enviar({
        para: pessoa.email,
        assunto: 'Código de confirmação do aceite — Coworking Impulso Maringá',
        texto:
          `Seu código para confirmar o aceite do Regimento Interno e do Termo de Autorização de Uso é ${codigo}. ` +
          'Ele vale por 10 minutos e só pode ser usado uma vez. Se você não pediu este código, ignore esta mensagem.',
      });
    } catch {
      await this.repositorio.invalidarCodigos(pessoa.email);
      throw new ErroNegocio(
        502,
        'ENVIO_EMAIL_FALHOU',
        'Não foi possível enviar o código por e-mail. Tente novamente.',
      );
    }

    return {
      indicacaoId,
      regimento: AceiteView.documento(docs.regimento),
      termo: AceiteView.documento(docs.termo),
      textoHash: docs.textoHash,
      expiraEm: registro.expiraEm.toISOString(),
    };
  }

  async confirmarTerminal(
    indicacaoId: string,
    entrada: ConfirmacaoAceiteTerminal,
    servidorId: string,
    ip: string | undefined,
  ) {
    const hoje = hojeIso();
    const { indicacao, docs } = await this.contexto(indicacaoId, hoje);
    if (entrada.textoHash !== docs.textoHash) {
      throw new ErroNegocio(
        409,
        'VERSAO_MUDOU',
        'O Regimento ou o Termo mudou desde o início do aceite. Comece de novo.',
      );
    }
    const pessoa = await this.pessoas.paraAceite(indicacao.pessoaId, hoje);
    if (pessoa.menor && entrada.responsavelLegalConfirmou !== true) {
      throw new ErroNegocio(
        422,
        'RESPONSAVEL_LEGAL_OBRIGATORIO',
        'A pessoa é menor de 18 anos: o responsável legal precisa confirmar o aceite.',
      );
    }

    const codigo = await this.repositorio.codigoAberto(pessoa.email);
    if (!codigo) {
      throw new ErroNegocio(422, 'CODIGO_INVALIDO', 'Código inválido. Peça um novo código.');
    }
    const esgotadas = () =>
      new ErroNegocio(
        429,
        'TENTATIVAS_ESGOTADAS',
        'Muitas tentativas erradas. Peça um novo código.',
      );
    if (codigo.tentativas >= MAX_TENTATIVAS) throw esgotadas();
    if (codigo.expiraEm.getTime() < Date.now()) {
      throw new ErroNegocio(422, 'CODIGO_EXPIRADO', 'O código expirou. Peça um novo código.');
    }
    if (!igual(hashDoCodigo(codigo.id, entrada.codigo), codigo.codigoHash)) {
      const atualizado = await this.repositorio.somarTentativa(codigo.id);
      if (atualizado.tentativas >= MAX_TENTATIVAS) throw esgotadas();
      throw new ErroNegocio(422, 'CODIGO_INVALIDO', 'Código inválido.');
    }

    return this.auditoria.emTransacao(async (tx, auditar) => {
      if (!(await this.repositorio.consumirCodigo(codigo.id, tx))) {
        throw new ErroNegocio(422, 'CODIGO_INVALIDO', 'Código inválido. Peça um novo código.');
      }
      await this.garantirSemAceite(indicacaoId, docs, tx);
      const a = await this.repositorio.criarAceite(
        {
          indicacaoId,
          regimentoId: docs.regimento.id,
          termoId: docs.termo.id,
          forma: 'ELETRONICO_TERMINAL',
          situacao: 'VALIDO',
          codigoConfirmacaoHash: codigo.codigoHash,
          ipOrigem: ip ?? null,
          responsavelLegalAceite: pessoa.menor,
        },
        servidorId,
        tx,
      );
      const view = AceiteView.aceite(a);
      await auditar({
        servidorId,
        acao: 'aceite.registrar',
        entidade: 'aceite',
        entidadeId: a.id,
        depois: view,
      });
      return view;
    });
  }

  // ───────── Aceite via SEI ─────────
  async registrarSei(indicacaoId: string, processoSei: string, servidorId: string, ip?: string) {
    if (!FORMATO_SEI.test(processoSei)) {
      throw new ErroNegocio(
        422,
        'PROCESSO_SEI_INVALIDO',
        'Informe o número do processo SEI (ex.: 2026.0001/000001-0).',
      );
    }
    const { docs } = await this.contexto(indicacaoId, hojeIso());
    return this.auditoria.emTransacao(async (tx, auditar) => {
      await this.garantirSemAceite(indicacaoId, docs, tx);
      const a = await this.repositorio.criarAceite(
        {
          indicacaoId,
          regimentoId: docs.regimento.id,
          termoId: docs.termo.id,
          forma: 'SEI',
          situacao: 'AGUARDANDO_APROVACAO_GESTOR',
          processoSei,
          ipOrigem: ip ?? null,
        },
        servidorId,
        tx,
      );
      const view = AceiteView.aceite(a);
      await auditar({
        servidorId,
        acao: 'aceite.registrar_sei',
        entidade: 'aceite',
        entidadeId: a.id,
        depois: view,
      });
      return view;
    });
  }

  /** O Autorizador aprova (o aceite passa a valer) ou recusa, com motivo (FR-020). */
  async decidir(aceiteId: string, entrada: DecisaoAceite, servidorId: string) {
    return this.auditoria.emTransacao(async (tx, auditar) => {
      const antes = await this.repositorio.aceitePorId(aceiteId, tx);
      if (!antes) throw naoEncontrada('Aceite');
      const jaDecidido = () =>
        new ErroNegocio(409, 'ACEITE_JA_DECIDIDO', 'Este aceite já foi decidido.');
      if (antes.situacao !== 'AGUARDANDO_APROVACAO_GESTOR') throw jaDecidido();

      const aprovar = entrada.decisao === 'APROVAR';
      const ok = await this.repositorio.decidirPendente(
        aceiteId,
        {
          situacao: aprovar ? 'VALIDO' : 'RECUSADO',
          motivoRecusa: aprovar ? null : entrada.motivo!,
        },
        servidorId,
        tx,
      );
      if (!ok) throw jaDecidido();
      const depois = (await this.repositorio.aceitePorId(aceiteId, tx))!;
      const view = AceiteView.aceite(depois);
      await auditar({
        servidorId,
        acao: 'aceite.decidir',
        entidade: 'aceite',
        entidadeId: aceiteId,
        antes: AceiteView.aceite(antes),
        depois: view,
      });
      return view;
    });
  }

  // ───────── Apoio ─────────
  /** A indicação precisa estar aprovada, em autorização em curso, e os documentos vigentes existir. */
  private async contexto(indicacaoId: string, hoje: string) {
    const indicacao = await this.autorizacoes.indicacaoPorId(indicacaoId);
    if (!indicacao) throw naoEncontrada('Indicação');
    if (indicacao.situacaoBase !== 'APROVADA') {
      throw new ErroNegocio(
        422,
        'INDICACAO_NAO_APROVADA',
        'A pessoa precisa ser aprovada pelo Autorizador antes do aceite.',
      );
    }
    if (deData(indicacao.autorizacao.fim) < hoje) {
      throw new ErroNegocio(422, 'AUTORIZACAO_ENCERRADA', 'A autorização já terminou.');
    }
    const v = await this.editais.vigentes(hoje);
    if (!v.REGIMENTO || !v.TERMO_AUTORIZACAO) {
      throw new ErroNegocio(
        422,
        'DOCUMENTOS_NORMATIVOS_AUSENTES',
        'Não há Regimento e Termo vigentes cadastrados.',
      );
    }
    const textoHash = createHash('sha256')
      .update(`${v.REGIMENTO.textoHash}:${v.TERMO_AUTORIZACAO.textoHash}`)
      .digest('hex');
    return { indicacao, docs: { regimento: v.REGIMENTO, termo: v.TERMO_AUTORIZACAO, textoHash } };
  }

  /** Não aceita novo aceite se já há um válido ou pendente das versões vigentes. */
  private async garantirSemAceite(
    indicacaoId: string,
    docs: { regimento: { id: string }; termo: { id: string } },
    tx?: Parameters<AceiteRepository['aceitesEmAberto']>[3],
  ) {
    const abertos = await this.repositorio.aceitesEmAberto(
      indicacaoId,
      docs.regimento.id,
      docs.termo.id,
      tx,
    );
    if (abertos.length > 0) {
      throw new ErroNegocio(
        409,
        'ACEITE_JA_REGISTRADO',
        'Já existe aceite das versões vigentes do Regimento e do Termo para esta pessoa.',
      );
    }
  }
}
