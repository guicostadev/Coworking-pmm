import { Injectable } from '@nestjs/common';
import { createTransport, type Transporter } from 'nodemailer';
import { CanalNotificacao, type Mensagem } from './canal-notificacao.js';

const REMETENTE_PADRAO = 'Coworking Impulso Maringá <nao-responda@coworking.local>';

/**
 * E-mail via SMTP (`SMTP_URL`; Mailpit em homologação). Com `SMTP_URL=memoria:` as mensagens ficam
 * numa lista em memória (`enviadas`), usada nos testes automatizados.
 */
@Injectable()
export class CanalEmail extends CanalNotificacao {
  readonly enviadas: Mensagem[] = [];
  private readonly emMemoria: boolean;
  private transporte?: Transporter;

  constructor() {
    super();
    this.emMemoria = (process.env.SMTP_URL ?? '').startsWith('memoria:');
  }

  async enviar(mensagem: Mensagem): Promise<void> {
    if (this.emMemoria) {
      this.enviadas.push(mensagem);
      return;
    }
    const url = process.env.SMTP_URL;
    if (!url) throw new Error('SMTP_URL não configurada');
    this.transporte ??= createTransport(url);
    await this.transporte.sendMail({
      from: process.env.EMAIL_REMETENTE ?? REMETENTE_PADRAO,
      to: mensagem.para,
      subject: mensagem.assunto,
      text: mensagem.texto,
      html: mensagem.html,
    });
  }
}
