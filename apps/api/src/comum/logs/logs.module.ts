import { Module } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';

/** Campos que nunca podem aparecer em log (constituição, princípio V). */
export const CAMPOS_SIGILOSOS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'res.headers["set-cookie"]',
  'req.body.cpf',
  'req.body.senha',
  'req.body.nascimento',
  'req.body.telefone',
  'req.body.codigo',
  'cpf',
  'senha',
  'nascimento',
  'telefone',
];

/** Mascara CPF (com ou sem pontuação) caso algum cliente o coloque no caminho da URL. */
export function mascararDocumentosNaUrl(url: string | undefined): string | undefined {
  return url
    ?.split('?')[0]
    ?.replace(/\d{3}\.\d{3}\.\d{3}-\d{2}/g, '[removido]')
    .replace(/(?<!\d)\d{11}(?!\d)/g, '[removido]');
}

/**
 * Destino das linhas de log. Em produção vai para a saída padrão; os testes trocam `destino`
 * para inspecionar o que realmente foi escrito (varredura de LGPD, T112).
 */
export const saidaDeLogs: { destino: (linha: string) => void } = {
  destino: (linha) => {
    process.stdout.write(linha);
  },
};

@Module({
  imports: [
    LoggerModule.forRoot({
      pinoHttp: {
        level: process.env.LOG_NIVEL ?? 'info',
        stream: { write: (linha: string) => saidaDeLogs.destino(linha) },
        redact: { paths: CAMPOS_SIGILOSOS, censor: '[removido]' },
        // Só método, rota sem query string e status: URLs não carregam dados pessoais.
        serializers: {
          req: (req: { id?: string; method?: string; url?: string }) => ({
            id: req.id,
            method: req.method,
            url: mascararDocumentosNaUrl(req.url),
          }),
          res: (res: { statusCode?: number }) => ({ statusCode: res.statusCode }),
        },
      },
    }),
  ],
})
export class LogsModule {}
