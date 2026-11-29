import {
  type AtualizarPessoa,
  type ConsultaPessoas,
  type NovaPessoa,
  type TermoResponsavelEntrada,
  validarCpf,
} from '@coworking/contratos';
import { Injectable } from '@nestjs/common';
import { ArquivosService } from '../../comum/arquivos/arquivos.service.js';
import { AuditoriaService } from '../../comum/auditoria/auditoria.service.js';
import { montarTextoBusca, termosDeBusca } from '../../comum/busca/normalizar.js';
import { hojeIso } from '../../comum/config/ambiente.js';
import { meioDoCpf } from '../../comum/cripto/cripto.js';
import { CriptoService } from '../../comum/cripto/cripto.service.js';
import { ErroNegocio } from '../../comum/erros/erro-negocio.js';
import { ehViolacaoDeUnicidade } from '../../comum/prisma/erros.js';
import { deData, paraData } from '../../comum/validacao.js';
import { AcessoPessoas } from './acesso-pessoas.js';
import { PessoasRepository, type SituacaoCadastroValor } from './pessoas.repository.js';
import { PessoasView } from './pessoas.view.js';

/** Imagem recebida do formulário (multipart), já em memória. */
export interface ImagemEnviada {
  buffer: Buffer;
  mimetype: string;
  size: number;
}

const naoEncontrada = () => new ErroNegocio(404, 'NAO_ENCONTRADO', 'Pessoa não encontrada.');

/** Dia em que a pessoa completa 18 anos. */
function dataMaioridade(nascimento: string): string {
  const [a, m, d] = nascimento.split('-').map(Number) as [number, number, number];
  return deData(new Date(Date.UTC(a + 18, m - 1, d)));
}

/** Idade completa em anos numa data (AAAA-MM-DD). */
function idadeEm(nascimento: string, hoje: string): number {
  const [a, m, d] = nascimento.split('-').map(Number) as [number, number, number];
  const [ha, hm, hd] = hoje.split('-').map(Number) as [number, number, number];
  return ha - a - (hm < m || (hm === m && hd < d) ? 1 : 0);
}

function conferirNascimento(nascimento: string, hoje: string): void {
  const real =
    !Number.isNaN(paraData(nascimento).getTime()) && deData(paraData(nascimento)) === nascimento;
  if (!real || nascimento > hoje || nascimento < '1900-01-01') {
    throw new ErroNegocio(422, 'NASCIMENTO_INVALIDO', 'Informe uma data de nascimento válida.');
  }
}

@Injectable()
export class PessoasService {
  constructor(
    private readonly repositorio: PessoasRepository,
    private readonly auditoria: AuditoriaService,
    private readonly cripto: CriptoService,
    private readonly arquivos: ArquivosService,
    private readonly acesso: AcessoPessoas,
  ) {}

  // ───────── Cadastro ─────────
  async criar(entrada: NovaPessoa, foto: ImagemEnviada | undefined, servidorId: string) {
    if (!validarCpf(entrada.cpf)) {
      throw new ErroNegocio(422, 'CPF_INVALIDO', 'O CPF informado não é válido.');
    }
    const hoje = hojeIso();
    conferirNascimento(entrada.nascimento, hoje);
    const cpfHmac = this.cripto.indiceDoCpf(entrada.cpf);
    await this.conferirDuplicidade(cpfHmac, entrada.email);

    const fotoSalva = foto
      ? await this.arquivos.salvarImagem(foto.buffer, {
          classificacao: 'FOTO',
          criadoPor: servidorId,
        })
      : null;
    const eMenorAte = dataMaioridade(entrada.nascimento);
    try {
      return await this.auditoria.emTransacao(async (tx, auditar) => {
        const p = await this.repositorio.criar(
          {
            nomeCompleto: entrada.nomeCompleto,
            nomeSocial: entrada.nomeSocial ?? null,
            cpfCifrado: this.cripto.cifrar(entrada.cpf),
            cpfHmac,
            cpfMeio: meioDoCpf(entrada.cpf),
            nascimentoCifrado: this.cripto.cifrar(entrada.nascimento),
            eMenorAte,
            email: entrada.email,
            telefoneCifrado: this.cripto.cifrar(entrada.telefone),
            perfil: entrada.perfil,
            projetoNome: entrada.projetoNome ?? null,
            projetoDescricao: entrada.projetoDescricao ?? null,
            fotoId: fotoSalva?.id ?? null,
            textoBusca: montarTextoBusca(
              entrada.nomeCompleto,
              entrada.nomeSocial,
              entrada.email,
              entrada.projetoNome,
            ),
            situacaoCadastro: eMenorAte > hoje ? 'AGUARDANDO_TERMO_RESPONSAVEL' : 'COMPLETO',
          },
          servidorId,
          tx,
        );
        const view = PessoasView.resumo(p, hoje);
        await auditar({
          servidorId,
          acao: 'pessoa.criar',
          entidade: 'pessoa',
          entidadeId: p.id,
          depois: view,
        });
        return view;
      });
    } catch (e) {
      if (fotoSalva) await this.arquivos.remover(fotoSalva.id).catch(() => undefined);
      if (ehViolacaoDeUnicidade(e)) await this.conferirDuplicidade(cpfHmac, entrada.email);
      throw e;
    }
  }

  async atualizar(
    id: string,
    mudancas: AtualizarPessoa,
    foto: ImagemEnviada | undefined,
    servidorId: string,
  ) {
    const hoje = hojeIso();
    const antes = await this.repositorio.porId(id);
    if (!antes) throw naoEncontrada();
    if (mudancas.nascimento) conferirNascimento(mudancas.nascimento, hoje);
    if (mudancas.email && mudancas.email !== antes.email) {
      const outra = await this.repositorio.porEmail(mudancas.email);
      if (outra) this.emailJaCadastrado(outra.id);
    }

    const fotoNova = foto
      ? await this.arquivos.salvarImagem(foto.buffer, {
          classificacao: 'FOTO',
          criadoPor: servidorId,
        })
      : null;
    const nomeCompleto = mudancas.nomeCompleto ?? antes.nomeCompleto;
    const nomeSocial = 'nomeSocial' in mudancas ? (mudancas.nomeSocial ?? null) : antes.nomeSocial;
    const email = mudancas.email ?? antes.email;
    const projetoNome =
      'projetoNome' in mudancas ? (mudancas.projetoNome ?? null) : antes.projetoNome;
    const eMenorAte = mudancas.nascimento ? dataMaioridade(mudancas.nascimento) : undefined;
    const situacao = this.situacaoAposMudanca(antes, eMenorAte, hoje);
    try {
      const resultado = await this.auditoria.emTransacao(async (tx, auditar) => {
        const depois = await this.repositorio.atualizar(
          id,
          {
            nomeCompleto,
            nomeSocial,
            email,
            projetoNome,
            textoBusca: montarTextoBusca(nomeCompleto, nomeSocial, email, projetoNome),
            ...(mudancas.perfil ? { perfil: mudancas.perfil } : {}),
            ...('projetoDescricao' in mudancas
              ? { projetoDescricao: mudancas.projetoDescricao ?? null }
              : {}),
            ...(mudancas.telefone
              ? { telefoneCifrado: this.cripto.cifrar(mudancas.telefone) }
              : {}),
            ...(mudancas.nascimento && eMenorAte
              ? {
                  nascimentoCifrado: this.cripto.cifrar(mudancas.nascimento),
                  eMenorAte,
                }
              : {}),
            ...(situacao ? { situacaoCadastro: situacao } : {}),
            ...(fotoNova ? { fotoId: fotoNova.id } : {}),
          },
          servidorId,
          tx,
        );
        await auditar({
          servidorId,
          acao: 'pessoa.alterar',
          entidade: 'pessoa',
          entidadeId: id,
          antes: PessoasView.resumo(antes, hoje),
          depois: PessoasView.resumo(depois, hoje),
        });
        return PessoasView.resumo(depois, hoje);
      });
      if (fotoNova && antes.fotoId)
        await this.arquivos.remover(antes.fotoId).catch(() => undefined);
      return resultado;
    } catch (e) {
      if (fotoNova) await this.arquivos.remover(fotoNova.id).catch(() => undefined);
      if (ehViolacaoDeUnicidade(e) && mudancas.email) {
        const outra = await this.repositorio.porEmail(mudancas.email);
        if (outra) this.emailJaCadastrado(outra.id);
      }
      throw e;
    }
  }

  /** Muda a situação do cadastro se a nova data de nascimento alterou a condição de menor. */
  private situacaoAposMudanca(
    antes: { situacaoCadastro: string; termo: unknown },
    novaMaioridade: string | undefined,
    hoje: string,
  ): SituacaoCadastroValor | undefined {
    if (!novaMaioridade) return undefined;
    const menor = novaMaioridade > hoje;
    if (menor && !antes.termo && antes.situacaoCadastro === 'COMPLETO') {
      return 'AGUARDANDO_TERMO_RESPONSAVEL';
    }
    if (!menor && antes.situacaoCadastro === 'AGUARDANDO_TERMO_RESPONSAVEL') return 'COMPLETO';
    return undefined;
  }

  // ───────── Consulta ─────────
  async listar(consulta: ConsultaPessoas) {
    const hoje = hojeIso();
    const filtro = {
      termos: termosDeBusca(consulta.busca),
      perfil: consulta.perfil,
      editalId: consulta.editalId,
      modalidadeId: consulta.modalidadeId,
    };
    if (!consulta.situacao && !consulta.acesso) {
      const { itens, total } = await this.repositorio.listar({
        ...filtro,
        pagina: consulta.pagina,
        tamanho: consulta.tamanho,
      });
      const situacoes = await this.acesso.situacoes(
        itens.map((p) => p.id),
        hoje,
      );
      return PessoasView.lista(itens, total, consulta.pagina, hoje, situacoes);
    }

    // Filtro por situação: ela é calculada (nunca gravada), então se filtra em memória sobre as
    // pessoas que já passaram pelos outros filtros e só depois se pagina.
    const ids = await this.repositorio.idsFiltrados(filtro);
    const todas = await this.acesso.situacoes(ids, hoje);
    const passam = ids.filter((id) => {
      const s = todas.get(id);
      if (!s) return false;
      if (consulta.situacao && s.codigo !== consulta.situacao) return false;
      if (consulta.acesso === 'LIBERADO' && !s.liberado) return false;
      if (consulta.acesso === 'SEM_ACESSO' && s.liberado) return false;
      return true;
    });
    const inicio = (consulta.pagina - 1) * consulta.tamanho;
    const itens = await this.repositorio.porIds(passam.slice(inicio, inicio + consulta.tamanho));
    return PessoasView.lista(itens, passam.length, consulta.pagina, hoje, todas);
  }

  /** O CPF vem no corpo da requisição (nunca na URL) e só casa pelo índice cego. */
  async buscarPorCpf(cpf: string) {
    if (!validarCpf(cpf))
      throw new ErroNegocio(422, 'CPF_INVALIDO', 'O CPF informado não é válido.');
    const p = await this.repositorio.porCpfHmac(this.cripto.indiceDoCpf(cpf));
    const hoje = hojeIso();
    const situacoes = await this.acesso.situacoes(p ? [p.id] : [], hoje);
    return PessoasView.lista(p ? [p] : [], p ? 1 : 0, 1, hoje, situacoes);
  }

  /**
   * Resumo (CPF mascarado) para quem consulta; a ficha completa exige `ver_ficha_completa` e cada
   * abertura vai para o log (FR-013, FR-039).
   */
  async obter(
    id: string,
    fichaCompleta: boolean,
    podeVerFichaCompleta: boolean,
    servidorId: string,
  ) {
    const hoje = hojeIso();
    if (!fichaCompleta) {
      const p = await this.repositorio.porId(id);
      if (!p) throw naoEncontrada();
      return PessoasView.resumo(p, hoje, (await this.acesso.situacoes([id], hoje)).get(id));
    }
    if (!podeVerFichaCompleta) {
      throw new ErroNegocio(
        403,
        'SEM_PERMISSAO',
        'Você não tem permissão para ver a ficha completa.',
      );
    }
    return this.auditoria.emTransacao(async (tx, auditar) => {
      const p = await this.repositorio.porId(id, tx);
      if (!p) throw naoEncontrada();
      await auditar({
        servidorId,
        acao: 'pessoa.ver_ficha_completa',
        entidade: 'pessoa',
        entidadeId: id,
      });
      return PessoasView.completa(
        p,
        {
          cpf: this.cripto.decifrar(p.cpfCifrado),
          nascimento: this.cripto.decifrar(p.nascimentoCifrado),
          telefone: this.cripto.decifrar(p.telefoneCifrado),
        },
        hoje,
        (await this.acesso.situacoes([id], hoje)).get(id),
      );
    });
  }

  async foto(id: string) {
    const p = await this.repositorio.porId(id);
    if (!p) throw naoEncontrada();
    if (!p.fotoId) throw new ErroNegocio(404, 'NAO_ENCONTRADO', 'A pessoa não tem foto.');
    return this.arquivos.obter(p.fotoId);
  }

  /** Para o módulo de autorizações: o que as regras de indicação precisam saber da pessoa. */
  async paraIndicacao(id: string, hoje: string) {
    const p = await this.repositorio.porId(id);
    if (!p) throw naoEncontrada();
    const nascimento = this.cripto.decifrar(p.nascimentoCifrado);
    return {
      id: p.id,
      situacaoCadastro: p.situacaoCadastro,
      idade: idadeEm(nascimento, hoje),
      menor: deData(p.eMenorAte) > hoje,
    };
  }

  /** Para o aceite no terminal: onde enviar o código e se a pessoa é menor de 18 anos. */
  async paraAceite(id: string, hoje: string) {
    const p = await this.repositorio.porId(id);
    if (!p) throw naoEncontrada();
    return { id: p.id, email: p.email, menor: deData(p.eMenorAte) > hoje };
  }

  /** Resumo (CPF mascarado) para a consulta de situação. */
  async resumoParaSituacao(id: string) {
    const p = await this.repositorio.porId(id);
    if (!p) throw naoEncontrada();
    return { ...PessoasView.resumo(p, hojeIso()), situacaoCadastroValor: p.situacaoCadastro };
  }

  /** Acha a pessoa pelo CPF (índice cego); o CPF nunca vai à URL. */
  async idPorCpf(cpf: string): Promise<string> {
    if (!validarCpf(cpf))
      throw new ErroNegocio(422, 'CPF_INVALIDO', 'O CPF informado não é válido.');
    const p = await this.repositorio.porCpfHmac(this.cripto.indiceDoCpf(cpf));
    if (!p) throw naoEncontrada();
    return p.id;
  }

  /** Para outros módulos (vínculos): a pessoa precisa existir. */
  async garantirExiste(id: string): Promise<void> {
    if (!(await this.repositorio.porId(id))) throw naoEncontrada();
  }

  // ───────── Termo do responsável (FR-011) ─────────
  async registrarTermo(
    id: string,
    entrada: TermoResponsavelEntrada,
    arquivo: ImagemEnviada | undefined,
    servidorId: string,
  ) {
    if (!arquivo) {
      throw new ErroNegocio(
        400,
        'ENTRADA_INVALIDA',
        'Os dados enviados são inválidos.',
        {},
        {
          arquivo: 'Envie a imagem do termo assinado.',
        },
      );
    }
    if (!validarCpf(entrada.responsavelCpf)) {
      throw new ErroNegocio(422, 'CPF_INVALIDO', 'O CPF do responsável não é válido.');
    }
    const hoje = hojeIso();
    const pessoa = await this.repositorio.porId(id);
    if (!pessoa) throw naoEncontrada();
    if (deData(pessoa.eMenorAte) <= hoje) {
      throw new ErroNegocio(422, 'PESSOA_NAO_E_MENOR', 'A pessoa não é menor de 18 anos.');
    }
    if (pessoa.termo) {
      throw new ErroNegocio(
        409,
        'TERMO_JA_REGISTRADO',
        'O termo do responsável já foi registrado.',
      );
    }
    const salvo = await this.arquivos.salvarImagem(arquivo.buffer, {
      classificacao: 'TERMO',
      criadoPor: servidorId,
    });
    try {
      return await this.auditoria.emTransacao(async (tx, auditar) => {
        await this.repositorio.criarTermo(
          {
            pessoaId: id,
            responsavelNome: entrada.responsavelNome,
            responsavelCpfHmac: this.cripto.indiceDoCpf(entrada.responsavelCpf),
            responsavelCpfCifrado: this.cripto.cifrar(entrada.responsavelCpf),
            parentesco: entrada.parentesco,
            arquivoId: salvo.id,
          },
          servidorId,
          tx,
        );
        const atualizada = await this.repositorio.definirSituacaoCadastro(id, 'COMPLETO', tx);
        await auditar({
          servidorId,
          acao: 'pessoa.registrar_termo_responsavel',
          entidade: 'pessoa',
          entidadeId: id,
          depois: { responsavelNome: entrada.responsavelNome, parentesco: entrada.parentesco },
        });
        return PessoasView.resumo(atualizada, hoje);
      });
    } catch (e) {
      await this.arquivos.remover(salvo.id).catch(() => undefined);
      if (ehViolacaoDeUnicidade(e)) {
        throw new ErroNegocio(
          409,
          'TERMO_JA_REGISTRADO',
          'O termo do responsável já foi registrado.',
        );
      }
      throw e;
    }
  }

  // ───────── Duplicidade ─────────
  private async conferirDuplicidade(cpfHmac: string, email: string): Promise<void> {
    const porCpf = await this.repositorio.porCpfHmac(cpfHmac);
    if (porCpf) {
      throw new ErroNegocio(
        409,
        'CPF_JA_CADASTRADO',
        'Já existe uma pessoa com este CPF. Abra o cadastro existente.',
        { pessoaId: porCpf.id },
      );
    }
    const porEmail = await this.repositorio.porEmail(email);
    if (porEmail) this.emailJaCadastrado(porEmail.id);
  }

  private emailJaCadastrado(pessoaId: string): never {
    throw new ErroNegocio(409, 'EMAIL_JA_CADASTRADO', 'Já existe uma pessoa com este e-mail.', {
      pessoaId,
    });
  }
}
