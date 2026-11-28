import { Injectable } from '@nestjs/common';
import { CanalNotificacao } from '../../comum/notificacoes/canal-notificacao.js';
import { PrismaService } from '../../comum/prisma/prisma.service.js';
import { criarAuth, type Auth } from './auth.config.js';

/** Guarda a instância única do Better Auth e a entrega aos controladores e guards. */
@Injectable()
export class AuthService {
  readonly auth: Auth;

  constructor(prisma: PrismaService, canal: CanalNotificacao) {
    this.auth = criarAuth(prisma, {
      enviarRedefinicao: async ({ email, nome, url }) => {
        await canal.enviar({
          para: email,
          assunto: 'Redefinição de senha — Coworking Impulso Maringá',
          texto: `Olá, ${nome}.\n\nPara escolher uma nova senha, abra o link abaixo (vale por 1 hora):\n${url}\n\nSe você não pediu a redefinição, ignore esta mensagem.`,
        });
      },
    });
  }
}
