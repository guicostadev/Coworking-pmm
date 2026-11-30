import type { Type } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { PERFIS_PADRAO, PERMISSOES_PERFIL_PADRAO } from '@coworking/contratos';
import request from 'supertest';
import { inject } from 'vitest';
import { criarApp } from '../../src/app.factory.js';
import { novoId } from '../../src/comum/ids.js';
import { PrismaService } from '../../src/comum/prisma/prisma.service.js';
import { ServidoresContaService } from '../../src/modulos/auth/servidores-conta.service.js';

export const SENHA_PADRAO = 'senha-de-teste-123';

export interface Ambiente {
  app: NestExpressApplication;
  prisma: PrismaService;
  contas: ServidoresContaService;
  http: () => ReturnType<typeof request>;
  limpar(): Promise<void>;
  semearPerfis(): Promise<void>;
  criarServidor(dados: {
    usuario: string;
    perfis?: string[];
    senha?: string;
    deveTrocarSenha?: boolean;
  }): Promise<{ id: string; usuario: string; senha: string }>;
  /** Faz login e devolve um agente com o cookie de sessão. */
  entrar(usuario: string, senha?: string): Promise<ReturnType<typeof request.agent>>;
  fechar(): Promise<void>;
}

/** Sobe a API real contra o banco da suíte (`globalSetup`). Cada arquivo de teste chama uma vez. */
export async function iniciarAmbiente(modulosExtras: Type[] = []): Promise<Ambiente> {
  // `AMBIENTE_BANCO_URL`: banco próprio do teste (ensaio de migração, sem o `globalSetup` da suíte).
  process.env.DATABASE_URL = process.env.AMBIENTE_BANCO_URL ?? inject('bancoUrl');
  process.env.AUTH_SECRET = 'segredo-de-teste-com-mais-de-32-caracteres!!';
  process.env.APP_AMBIENTE = 'desenvolvimento';
  process.env.APP_URL = 'http://localhost';
  process.env.LOG_NIVEL = 'silent';
  // Chaves fixas só de teste (32 bytes em base64): cifra de campo e índice cego do CPF.
  process.env.CHAVE_CIFRA ??= Buffer.alloc(32, 7).toString('base64');
  process.env.CHAVE_HMAC ??= Buffer.alloc(32, 9).toString('base64');
  process.env.SMTP_URL = 'memoria:';
  process.env.LIMITE_LOGIN_POR_MINUTO ??= '1000';
  const app = await criarApp(modulosExtras);
  await app.init();
  const prisma = app.get(PrismaService);
  const contas = app.get(ServidoresContaService);
  const http = () => request(app.getHttpServer());

  const amb: Ambiente = {
    app,
    prisma,
    contas,
    http,
    async limpar() {
      // Ordem respeita as chaves estrangeiras.
      await prisma.registroAuditoria.deleteMany();
      await prisma.codigoConfirmacao.deleteMany();
      await prisma.aceite.deleteMany();
      await prisma.decisaoAdministrativa.updateMany({ data: { recursoDeId: null } });
      await prisma.decisaoAdministrativa.deleteMany();
      await prisma.ocupacaoVigente.deleteMany();
      // Renovação aponta para a linha anterior (RESTRICT): desfaz as referências antes de apagar.
      await prisma.indicacao.updateMany({ data: { renovadaDeId: null } });
      await prisma.indicacao.deleteMany();
      await prisma.revisaoModalidade.deleteMany();
      await prisma.autorizacao.updateMany({ data: { renovadaDeId: null } });
      await prisma.autorizacao.deleteMany();
      await prisma.termoResponsavel.deleteMany();
      await prisma.vinculoOrganizacao.deleteMany();
      await prisma.autorizacaoImagem.deleteMany();
      await prisma.requisicaoDados.deleteMany();
      await prisma.pessoa.deleteMany();
      await prisma.arquivo.deleteMany();
      await prisma.acaoHorario.deleteMany();
      await prisma.acao.deleteMany();
      await prisma.organizacao.deleteMany();
      await prisma.modalidadeTurno.deleteMany();
      await prisma.modalidade.deleteMany();
      await prisma.edital.deleteMany();
      await prisma.programa.deleteMany();
      await prisma.excecaoData.deleteMany();
      await prisma.espacoTrabalho.deleteMany();
      await prisma.turno.deleteMany();
      await prisma.configuracaoFuncionamento.deleteMany();
      await prisma.regraRetencao.deleteMany();
      await prisma.documentoNormativo.deleteMany();
      await prisma.feriado.deleteMany();
      await prisma.sessao.deleteMany();
      await prisma.conta.deleteMany();
      await prisma.verificacao.deleteMany();
      await prisma.servidorPerfil.deleteMany();
      await prisma.perfilPermissao.deleteMany();
      await prisma.perfil.deleteMany();
      await prisma.servidor.deleteMany();
    },
    async semearPerfis() {
      for (const nome of PERFIS_PADRAO) {
        await prisma.perfil.create({
          data: {
            id: novoId(),
            nome,
            sistema: true,
            permissoes: {
              create: PERMISSOES_PERFIL_PADRAO[nome].map((permissao) => ({ permissao })),
            },
          },
        });
      }
    },
    async criarServidor({ usuario, perfis = [], senha = SENHA_PADRAO, deveTrocarSenha = false }) {
      const { id } = await contas.criarConta({
        usuario,
        nome: `Servidor ${usuario}`,
        email: `${usuario}@teste.local`,
        senha,
        deveTrocarSenha,
      });
      for (const nome of perfis) {
        const perfil = await prisma.perfil.findUniqueOrThrow({ where: { nome } });
        await prisma.servidorPerfil.create({ data: { servidorId: id, perfilId: perfil.id } });
      }
      return { id, usuario, senha };
    },
    async entrar(usuario, senha = SENHA_PADRAO) {
      const agente = request.agent(app.getHttpServer()).set('X-Coworking-CSRF', '1');
      const res = await agente.post('/api/v1/auth/sign-in/username').send({ usuario, senha });
      if (res.status !== 200) throw new Error(`Login de teste falhou: ${res.status}`);
      return agente;
    },
    async fechar() {
      await app.close();
    },
  };
  return amb;
}
