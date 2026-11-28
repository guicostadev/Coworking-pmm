import { createHash } from 'node:crypto';
import {
  type AcaoEntrada,
  type DocumentoNormativoEntrada,
  type EditalEntrada,
  type ModalidadeEntrada,
  type ProgramaEntrada,
} from '@coworking/contratos';
import { Injectable } from '@nestjs/common';
import { hojeIso } from '../../comum/config/ambiente.js';
import { AuditoriaService, type Tx } from '../../comum/auditoria/auditoria.service.js';
import { ErroNegocio } from '../../comum/erros/erro-negocio.js';
import { ehViolacaoDeUnicidade as ehUnico } from '../../comum/prisma/erros.js';
import { CoworkingService } from '../coworking/coworking.service.js';
import { cargaCabeNosTurnos } from '../coworking/regras-funcionamento.js';
import { EditaisRepository } from './editais.repository.js';
import { EditaisView } from './editais.view.js';

const naoEncontrado = (o: string) => new ErroNegocio(404, 'NAO_ENCONTRADO', `${o} não encontrado.`);

@Injectable()
export class EditaisService {
  constructor(
    private readonly repositorio: EditaisRepository,
    private readonly auditoria: AuditoriaService,
    private readonly coworking: CoworkingService,
  ) {}

  // ───────── Programas ─────────
  async listarProgramas() {
    return EditaisView.programas(await this.repositorio.listarProgramas());
  }

  async criarPrograma(e: ProgramaEntrada, servidorId: string) {
    try {
      return await this.auditoria.emTransacao(async (tx, auditar) => {
        const p = await this.repositorio.criarPrograma(e, servidorId, tx);
        await auditar({
          servidorId,
          acao: 'programa.criar',
          entidade: 'programa',
          entidadeId: p.id,
          depois: e,
        });
        return EditaisView.programa(p);
      });
    } catch (err) {
      if (ehUnico(err))
        throw new ErroNegocio(409, 'NOME_DUPLICADO', 'Já existe um programa com esse nome.');
      throw err;
    }
  }

  async alterarPrograma(id: string, e: ProgramaEntrada, servidorId: string) {
    try {
      return await this.auditoria.emTransacao(async (tx, auditar) => {
        const antes = await this.repositorio.programaPorId(id, tx);
        if (!antes) throw naoEncontrado('Programa');
        const p = await this.repositorio.atualizarPrograma(id, e, servidorId, tx);
        await auditar({
          servidorId,
          acao: 'programa.alterar',
          entidade: 'programa',
          entidadeId: id,
          antes: EditaisView.programa(antes),
          depois: EditaisView.programa(p),
        });
        return EditaisView.programa(p);
      });
    } catch (err) {
      if (ehUnico(err))
        throw new ErroNegocio(409, 'NOME_DUPLICADO', 'Já existe um programa com esse nome.');
      throw err;
    }
  }

  // ───────── Editais ─────────
  private conferirVigenciaEdital(e: EditalEntrada) {
    if (e.vigenciaFim < e.vigenciaInicio) {
      throw new ErroNegocio(
        422,
        'VIGENCIA_INVALIDA',
        'O fim da vigência deve ser depois do início.',
      );
    }
  }

  async listarEditais() {
    return EditaisView.editais(await this.repositorio.listarEditais());
  }

  async obterEdital(id: string) {
    const e = await this.repositorio.editalComModalidades(id);
    if (!e) throw naoEncontrado('Edital');
    return EditaisView.editalComModalidades(e);
  }

  async criarEdital(e: EditalEntrada, servidorId: string) {
    this.conferirVigenciaEdital(e);
    try {
      return await this.auditoria.emTransacao(async (tx, auditar) => {
        if (!(await this.repositorio.programaPorId(e.programaId, tx)))
          throw naoEncontrado('Programa');
        const criado = await this.repositorio.criarEdital(e, servidorId, tx);
        await auditar({
          servidorId,
          acao: 'edital.criar',
          entidade: 'edital',
          entidadeId: criado.id,
          depois: EditaisView.edital(criado),
        });
        return EditaisView.edital(criado);
      });
    } catch (err) {
      if (ehUnico(err))
        throw new ErroNegocio(
          409,
          'EDITAL_DUPLICADO',
          'Já existe um edital com esse número e ano neste programa.',
        );
      throw err;
    }
  }

  async alterarEdital(id: string, e: EditalEntrada, servidorId: string) {
    this.conferirVigenciaEdital(e);
    try {
      return await this.auditoria.emTransacao(async (tx, auditar) => {
        const antes = await this.repositorio.editalPorId(id, tx);
        if (!antes) throw naoEncontrado('Edital');
        const somaVagas = await this.repositorio.somaVagasModalidades(id, undefined, tx);
        if (somaVagas > e.vagasTotal) {
          throw new ErroNegocio(
            422,
            'VAGAS_EXCEDEM_EDITAL',
            'As vagas das modalidades passam do total do edital.',
          );
        }
        const depois = await this.repositorio.atualizarEdital(id, e, servidorId, tx);
        await auditar({
          servidorId,
          acao: 'edital.alterar',
          entidade: 'edital',
          entidadeId: id,
          antes: EditaisView.edital(antes),
          depois: EditaisView.edital(depois),
        });
        return EditaisView.edital(depois);
      });
    } catch (err) {
      if (ehUnico(err))
        throw new ErroNegocio(
          409,
          'EDITAL_DUPLICADO',
          'Já existe um edital com esse número e ano neste programa.',
        );
      throw err;
    }
  }

  // ───────── Modalidades ─────────
  private async conferirModalidade(
    tx: Tx,
    editalId: string,
    m: ModalidadeEntrada,
    ignorarId?: string,
  ) {
    const edital = await this.repositorio.editalPorId(editalId, tx);
    if (!edital) throw naoEncontrado('Edital');
    const conf = await this.coworking.vigente(hojeIso());
    const turnos = (conf?.turnos ?? []).map((t) => ({
      diaSemana: t.diaSemana,
      nome: t.nome,
      inicio: t.inicio,
      fim: t.fim,
      exigeReserva: t.exigeReserva,
    }));
    const nomes = [...new Set(m.turnos)];
    if (
      !cargaCabeNosTurnos(m.cargaHorariaSemanalMin, nomes, turnos) ||
      nomes.some((n) => !turnos.some((t) => t.nome === n))
    ) {
      throw new ErroNegocio(
        422,
        'CARGA_INCOMPATIVEL_COM_FUNCIONAMENTO',
        'A carga horária não cabe nos turnos do funcionamento.',
      );
    }
    const outras = await this.repositorio.somaVagasModalidades(editalId, ignorarId, tx);
    if (outras + m.vagas > edital.vagasTotal) {
      throw new ErroNegocio(
        422,
        'VAGAS_EXCEDEM_EDITAL',
        'As vagas das modalidades passam do total do edital.',
      );
    }
    return nomes;
  }

  async criarModalidade(editalId: string, m: ModalidadeEntrada, servidorId: string) {
    try {
      return await this.auditoria.emTransacao(async (tx, auditar) => {
        const nomes = await this.conferirModalidade(tx, editalId, m);
        const criada = await this.repositorio.criarModalidade(
          editalId,
          { ...m, turnos: nomes },
          servidorId,
          tx,
        );
        await auditar({
          servidorId,
          acao: 'modalidade.criar',
          entidade: 'modalidade',
          entidadeId: criada.id,
          depois: EditaisView.modalidade(criada),
        });
        return EditaisView.modalidade(criada);
      });
    } catch (err) {
      if (ehUnico(err))
        throw new ErroNegocio(
          409,
          'NOME_DUPLICADO',
          'Já existe uma modalidade com esse nome neste edital.',
        );
      throw err;
    }
  }

  async alterarModalidade(editalId: string, id: string, m: ModalidadeEntrada, servidorId: string) {
    try {
      return await this.auditoria.emTransacao(async (tx, auditar) => {
        const antes = await this.repositorio.modalidadeDoEdital(id, editalId, tx);
        if (!antes) throw naoEncontrado('Modalidade');
        const nomes = await this.conferirModalidade(tx, editalId, m, id);
        const depois = await this.repositorio.atualizarModalidade(
          id,
          { ...m, turnos: nomes },
          servidorId,
          tx,
        );
        await auditar({
          servidorId,
          acao: 'modalidade.alterar',
          entidade: 'modalidade',
          entidadeId: id,
          antes: EditaisView.modalidade(antes),
          depois: EditaisView.modalidade(depois),
        });
        return EditaisView.modalidade(depois);
      });
    } catch (err) {
      if (ehUnico(err))
        throw new ErroNegocio(
          409,
          'NOME_DUPLICADO',
          'Já existe uma modalidade com esse nome neste edital.',
        );
      throw err;
    }
  }

  // ───────── Ações ─────────
  async listarAcoes() {
    return EditaisView.acoes(await this.repositorio.listarAcoes());
  }

  async obterAcao(id: string) {
    const a = await this.repositorio.acaoPorId(id);
    if (!a) throw naoEncontrado('Ação');
    return EditaisView.acao(a);
  }

  private async conferirAcao(tx: Tx, a: AcaoEntrada) {
    if (a.periodoFim < a.periodoInicio) {
      throw new ErroNegocio(
        422,
        'VIGENCIA_INVALIDA',
        'O fim do período deve ser depois do início.',
      );
    }
    const org = await this.repositorio.organizacaoPorId(a.organizacaoId, tx);
    if (!org) throw naoEncontrado('Organização');
    if (org.tipo !== 'INSTITUICAO') {
      throw new ErroNegocio(
        422,
        'ORGANIZACAO_NAO_E_INSTITUICAO',
        'A organização da ação deve ser uma instituição.',
      );
    }
    if (a.programaId && !(await this.repositorio.programaPorId(a.programaId, tx)))
      throw naoEncontrado('Programa');
    const conf = await this.coworking.vigente(hojeIso());
    const existentes = new Set((conf?.turnos ?? []).map((t) => `${t.diaSemana}|${t.nome}`));
    if (a.horarios.some((h) => !existentes.has(`${h.diaSemana}|${h.turno}`))) {
      throw new ErroNegocio(
        422,
        'HORARIO_FORA_DO_FUNCIONAMENTO',
        'Há horário fora do funcionamento do coworking.',
      );
    }
  }

  async criarAcao(a: AcaoEntrada, servidorId: string) {
    return this.auditoria.emTransacao(async (tx, auditar) => {
      await this.conferirAcao(tx, a);
      const criada = await this.repositorio.criarAcao(a, servidorId, tx);
      await auditar({
        servidorId,
        acao: 'acao.criar',
        entidade: 'acao',
        entidadeId: criada.id,
        depois: EditaisView.acao(criada),
      });
      return EditaisView.acao(criada);
    });
  }

  async alterarAcao(id: string, a: AcaoEntrada, servidorId: string) {
    return this.auditoria.emTransacao(async (tx, auditar) => {
      const antes = await this.repositorio.acaoPorId(id, tx);
      if (!antes) throw naoEncontrado('Ação');
      await this.conferirAcao(tx, a);
      const depois = await this.repositorio.atualizarAcao(id, a, servidorId, tx);
      await auditar({
        servidorId,
        acao: 'acao.alterar',
        entidade: 'acao',
        entidadeId: id,
        antes: EditaisView.acao(antes),
        depois: EditaisView.acao(depois),
      });
      return EditaisView.acao(depois);
    });
  }

  // ───────── Documentos normativos ─────────
  async vigentes(data = hojeIso()) {
    const [regimento, termo] = await Promise.all([
      this.repositorio.documentoVigente('REGIMENTO', data),
      this.repositorio.documentoVigente('TERMO_AUTORIZACAO', data),
    ]);
    return {
      REGIMENTO: regimento ? EditaisView.documento(regimento) : null,
      TERMO_AUTORIZACAO: termo ? EditaisView.documento(termo) : null,
    };
  }

  async criarDocumento(e: DocumentoNormativoEntrada, servidorId: string) {
    const textoHash = createHash('sha256').update(e.texto).digest('hex');
    try {
      return await this.auditoria.emTransacao(async (tx, auditar) => {
        const d = await this.repositorio.criarDocumento(e, textoHash, servidorId, tx);
        await auditar({
          servidorId,
          acao: 'documento_normativo.criar',
          entidade: 'documento_normativo',
          entidadeId: d.id,
          depois: EditaisView.documento(d),
        });
        return EditaisView.documento(d);
      });
    } catch (err) {
      if (ehUnico(err))
        throw new ErroNegocio(
          409,
          'VERSAO_DUPLICADA',
          'Já existe essa versão para o tipo de documento.',
        );
      throw err;
    }
  }
}
