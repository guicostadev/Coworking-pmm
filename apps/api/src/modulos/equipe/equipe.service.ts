import { randomBytes } from 'node:crypto';
import type { NovoServidor, PerfilEntrada } from '@coworking/contratos';
import { Injectable } from '@nestjs/common';
import { AuditoriaService, type Tx } from '../../comum/auditoria/auditoria.service.js';
import { ErroNegocio } from '../../comum/erros/erro-negocio.js';
import { CanalNotificacao } from '../../comum/notificacoes/canal-notificacao.js';
import { ehViolacaoDeUnicidade } from '../../comum/prisma/erros.js';
import { AuthService } from '../auth/auth.service.js';
import { ServidoresContaService } from '../auth/servidores-conta.service.js';
import { EquipeRepository } from './equipe.repository.js';
import { EquipeView, type PerfilView, type ServidorView } from './equipe.view.js';

/** Permissões cuja posse nunca pode zerar entre os servidores ativos, e o erro de cada uma. */
const PROTEGIDAS = [
  { permissao: 'gerir_perfis', codigo: 'ULTIMO_ADMINISTRADOR' },
  { permissao: 'gerir_servidores', codigo: 'ULTIMO_ADMINISTRADOR' },
  { permissao: 'aprovar_indicacao', codigo: 'ULTIMO_AUTORIZADOR' },
] as const;

const MENSAGEM_CONTINUIDADE: Record<string, string> = {
  ULTIMO_ADMINISTRADOR: 'O sistema precisa ter ao menos um administrador ativo.',
  ULTIMO_AUTORIZADOR: 'O sistema precisa ter ao menos um autorizador ativo.',
};

const nomes = (s: { perfis: { perfil: { nome: string } }[] }) => s.perfis.map((p) => p.perfil.nome);

/** Senha provisória de 16 caracteres, gerada na hora e nunca guardada nem auditada. */
function gerarSenhaProvisoria(): string {
  return randomBytes(12).toString('base64url');
}

@Injectable()
export class EquipeService {
  constructor(
    private readonly repositorio: EquipeRepository,
    private readonly contas: ServidoresContaService,
    private readonly authService: AuthService,
    private readonly canal: CanalNotificacao,
    private readonly auditoria: AuditoriaService,
  ) {}

  // ───────── Servidores ─────────

  async listarServidores(): Promise<ServidorView[]> {
    return (await this.repositorio.listarServidores()).map(EquipeView.servidor);
  }

  async criarServidor(dados: NovoServidor, atorId: string): Promise<ServidorView> {
    const perfilIds = [...new Set(dados.perfis)];
    const perfis = await this.exigirPerfis(perfilIds);
    const usuario = dados.usuario.toLowerCase();
    await this.exigirLivre(usuario, dados.email);

    const senha = gerarSenhaProvisoria();
    let id: string;
    try {
      ({ id } = await this.contas.criarConta({
        usuario: dados.usuario,
        nome: dados.nome,
        email: dados.email,
        senha,
        deveTrocarSenha: true,
      }));
    } catch (e) {
      // Pedido concorrente com o mesmo usuário ou e-mail: devolve o conflito, não um erro 500.
      if (ehViolacaoDeUnicidade(e)) await this.exigirLivre(usuario, dados.email);
      throw e;
    }

    await this.auditoria.emTransacao(async (tx, auditar) => {
      await this.repositorio.definirPerfis(tx, id, perfilIds);
      await auditar({
        servidorId: atorId,
        acao: 'servidor.criar',
        entidade: 'servidor',
        entidadeId: id,
        depois: {
          usuario,
          nome: dados.nome,
          email: dados.email,
          perfis: perfis.map((p) => p.nome).sort(),
        },
      });
    });

    await this.enviarSenhaProvisoria(dados.email, dados.nome, usuario, senha, 'criada');
    return this.obterView(id);
  }

  async alterarPerfis(id: string, perfilIdsEntrada: string[], atorId: string) {
    const perfilIds = [...new Set(perfilIdsEntrada)];
    const perfis = await this.exigirPerfis(perfilIds);
    await this.auditoria.emTransacao(async (tx, auditar) => {
      await this.repositorio.trancarPerfis(tx);
      const antes = await this.contagens(tx);
      const servidor = await this.exigirServidor(id, tx);
      await this.repositorio.definirPerfis(tx, id, perfilIds);
      await this.garantirContinuidade(tx, antes);
      await auditar({
        servidorId: atorId,
        acao: 'servidor.perfis_alterar',
        entidade: 'servidor',
        entidadeId: id,
        antes: { perfis: nomes(servidor).sort() },
        depois: { perfis: perfis.map((p) => p.nome).sort() },
      });
    });
    return this.obterView(id);
  }

  async desativar(id: string, atorId: string): Promise<ServidorView> {
    await this.auditoria.emTransacao(async (tx, auditar) => {
      await this.repositorio.trancarPerfis(tx);
      const antes = await this.contagens(tx);
      const servidor = await this.exigirServidor(id, tx);
      if (!servidor.ativo) return; // já desativado: nada a fazer
      await this.repositorio.desativar(tx, id);
      await this.garantirContinuidade(tx, antes);
      await auditar({
        servidorId: atorId,
        acao: 'servidor.desativar',
        entidade: 'servidor',
        entidadeId: id,
        antes: { ativo: true },
        depois: { ativo: false },
      });
    });
    return this.obterView(id);
  }

  async reativar(id: string, atorId: string): Promise<ServidorView> {
    await this.auditoria.emTransacao(async (tx, auditar) => {
      const servidor = await this.exigirServidor(id, tx);
      if (servidor.ativo) return;
      await this.repositorio.reativar(tx, id);
      await auditar({
        servidorId: atorId,
        acao: 'servidor.reativar',
        entidade: 'servidor',
        entidadeId: id,
        antes: { ativo: false },
        depois: { ativo: true },
      });
    });
    return this.obterView(id);
  }

  /** Redefinição feita pelo administrador: senha provisória nova por e-mail, troca obrigatória. */
  async redefinirSenha(id: string, atorId: string): Promise<ServidorView> {
    const servidor = await this.exigirServidor(id);
    const senha = gerarSenhaProvisoria();
    const ctx = await this.authService.auth.$context;
    await ctx.internalAdapter.updatePassword(id, await ctx.password.hash(senha));
    await this.auditoria.emTransacao(async (tx, auditar) => {
      await this.repositorio.exigirTrocaDeSenha(tx, id);
      await auditar({
        servidorId: atorId,
        acao: 'servidor.redefinir_senha',
        entidade: 'servidor',
        entidadeId: id,
      });
    });
    await this.enviarSenhaProvisoria(
      servidor.email,
      servidor.name,
      servidor.username ?? '',
      senha,
      'redefinida',
    );
    return this.obterView(id);
  }

  // ───────── Perfis ─────────

  async listarPerfis(): Promise<PerfilView[]> {
    return (await this.repositorio.listarPerfis()).map(EquipeView.perfil);
  }

  async criarPerfil(dados: PerfilEntrada, atorId: string): Promise<PerfilView> {
    const permissoes = [...new Set(dados.permissoes)].sort();
    await this.exigirNomeLivre(dados.nome);
    try {
      return await this.auditoria.emTransacao(async (tx, auditar) => {
        const perfil = await this.repositorio.criarPerfil(tx, dados.nome, permissoes, atorId);
        await auditar({
          servidorId: atorId,
          acao: 'perfil.criar',
          entidade: 'perfil',
          entidadeId: perfil.id,
          depois: { nome: dados.nome, permissoes },
        });
        return EquipeView.perfil(perfil);
      });
    } catch (e) {
      if (ehViolacaoDeUnicidade(e)) await this.exigirNomeLivre(dados.nome);
      throw e;
    }
  }

  async atualizarPerfil(id: string, dados: PerfilEntrada, atorId: string): Promise<PerfilView> {
    const permissoes = [...new Set(dados.permissoes)].sort();
    return this.auditoria.emTransacao(async (tx, auditar) => {
      await this.repositorio.trancarPerfis(tx);
      const antes = await this.contagens(tx);
      const atual = await this.repositorio.perfil(id, tx);
      if (!atual) throw new ErroNegocio(404, 'NAO_ENCONTRADO', 'Perfil não encontrado.');

      if (atual.sistema && dados.nome !== atual.nome) {
        throw new ErroNegocio(
          409,
          'PERFIL_DO_SISTEMA_NAO_RENOMEAVEL',
          'Os perfis padrão do sistema não podem ser renomeados.',
        );
      }
      if (atual.sistema && atual.nome === 'Administrador' && !permissoes.includes('gerir_perfis')) {
        throw new ErroNegocio(
          409,
          'ADMIN_SEM_GERIR_PERFIS',
          'O perfil Administrador não pode perder a permissão de gerir perfis.',
        );
      }
      if (dados.nome !== atual.nome) await this.exigirNomeLivre(dados.nome);

      const perfil = await this.repositorio.atualizarPerfil(tx, id, dados.nome, permissoes, atorId);
      await this.garantirContinuidade(tx, antes);
      await auditar({
        servidorId: atorId,
        acao: 'perfil.alterar',
        entidade: 'perfil',
        entidadeId: id,
        antes: {
          nome: atual.nome,
          permissoes: atual.permissoes.map((p) => p.permissao).sort(),
        },
        depois: { nome: dados.nome, permissoes },
      });
      return EquipeView.perfil(perfil);
    });
  }

  // ───────── Apoio ─────────

  private async obterView(id: string): Promise<ServidorView> {
    return EquipeView.servidor(await this.exigirServidor(id));
  }

  private async exigirServidor(id: string, tx?: Tx) {
    const servidor = await this.repositorio.servidor(id, tx);
    if (!servidor) throw new ErroNegocio(404, 'NAO_ENCONTRADO', 'Servidor não encontrado.');
    return servidor;
  }

  private async exigirPerfis(ids: string[]) {
    const perfis = await this.repositorio.perfisPorIds(ids);
    if (perfis.length !== ids.length) {
      throw new ErroNegocio(422, 'PERFIL_INEXISTENTE', 'Algum dos perfis informados não existe.');
    }
    return perfis;
  }

  private async exigirLivre(usuario: string, email: string): Promise<void> {
    if (await this.repositorio.porUsuario(usuario)) {
      throw new ErroNegocio(409, 'USUARIO_DUPLICADO', 'Já existe um servidor com esse usuário.');
    }
    if (await this.repositorio.porEmail(email)) {
      throw new ErroNegocio(409, 'EMAIL_DUPLICADO', 'Já existe um servidor com esse e-mail.');
    }
  }

  private async exigirNomeLivre(nome: string): Promise<void> {
    if (await this.repositorio.perfilPorNome(nome)) {
      throw new ErroNegocio(409, 'NOME_DUPLICADO', 'Já existe um perfil com esse nome.');
    }
  }

  private async contagens(tx: Tx): Promise<Map<string, number>> {
    const mapa = new Map<string, number>();
    for (const { permissao } of PROTEGIDAS) {
      mapa.set(permissao, await this.repositorio.contarAtivosComPermissao(tx, permissao));
    }
    return mapa;
  }

  /**
   * Depois da alteração, nenhuma permissão protegida pode ter ficado sem dono se tinha antes.
   * Lançar aqui desfaz a transação inteira. Quem não tinha dono desde o início não bloqueia nada.
   */
  private async garantirContinuidade(tx: Tx, antes: Map<string, number>): Promise<void> {
    for (const { permissao, codigo } of PROTEGIDAS) {
      if ((antes.get(permissao) ?? 0) === 0) continue;
      if ((await this.repositorio.contarAtivosComPermissao(tx, permissao)) === 0) {
        throw new ErroNegocio(409, codigo, MENSAGEM_CONTINUIDADE[codigo]!);
      }
    }
  }

  private async enviarSenhaProvisoria(
    email: string,
    nome: string,
    usuario: string,
    senha: string,
    situacao: 'criada' | 'redefinida',
  ): Promise<void> {
    const base = process.env.APP_URL ?? 'http://localhost:8080';
    try {
      await this.canal.enviar({
        para: email,
        assunto: `Acesso ao sistema — Coworking Impulso Maringá`,
        texto:
          `Olá, ${nome}.\n\nSua conta foi ${situacao}.\n` +
          `Endereço: ${base}\nUsuário: ${usuario}\nSenha provisória: ${senha}\n\n` +
          'No primeiro acesso o sistema pede para você escolher uma senha nova. ' +
          'Se você não esperava esta mensagem, avise o administrador.',
      });
    } catch {
      throw new ErroNegocio(
        502,
        'ENVIO_EMAIL_FALHOU',
        'A conta foi salva, mas não foi possível enviar a senha provisória por e-mail. ' +
          'Use "Redefinir senha" para tentar de novo.',
      );
    }
  }
}
