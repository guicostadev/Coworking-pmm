export interface Mensagem {
  para: string;
  assunto: string;
  texto: string;
  html?: string;
}

/** Canal de saída para o cidadão ou o servidor. Hoje só e-mail; WhatsApp/SMS entrariam aqui. */
export abstract class CanalNotificacao {
  abstract enviar(mensagem: Mensagem): Promise<void>;
}
