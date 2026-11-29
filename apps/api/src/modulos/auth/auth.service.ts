import { Injectable } from '@nestjs/common';
import { CanalNotificacao } from '../../comum/notificacoes/canal-notificacao.js';
import { PrismaService } from '../../comum/prisma/prisma.service.js';
import { criarAuth, type Auth } from './auth.config.js';
import { ServidoresRepository } from './servidores.repository.js';

/** Guarda a instância única do Better Auth e a entrega aos controladores e guards. */
@Injectable()
export class AuthService {
  readonly auth: Auth;

  constructor(prisma: PrismaService, canal: CanalNotificacao, servidores: ServidoresRepository) {
    this.auth = criarAuth(prisma, {
      enviarRedefinicao: async ({ userId, email, nome, token }) => {
        // Conta desativada não recebe link (e a resposta ao pedido continua igual: não revela nada).
        const servidor = await servidores.porId(userId);
        if (!servidor?.ativo) return;
        const base = process.env.APP_URL ?? 'http://localhost:8080';
        const link = `${base}/redefinir-senha?token=${encodeURIComponent(token)}`;
        await canal.enviar({
          para: email,
          assunto: 'Redefinição de senha — Coworking Impulso Maringá',
          texto: `Olá, ${nome}.\n\nPara escolher uma nova senha, abra o link abaixo (vale por 1 hora e só pode ser usado uma vez):\n${link}\n\nSe você não pediu a redefinição, ignore esta mensagem.`,
        });
      },
      aoRedefinir: async (userId) => {
        await servidores.zerarTentativas(userId);
        await servidores.definirTrocaDeSenha(userId, false);
      },
    });
  }
}
