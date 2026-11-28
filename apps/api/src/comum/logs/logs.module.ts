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

@Module({
  imports: [
    LoggerModule.forRoot({
      pinoHttp: {
        level: process.env.LOG_NIVEL ?? 'info',
        redact: { paths: CAMPOS_SIGILOSOS, censor: '[removido]' },
        // Só método, rota sem query string e status: URLs não carregam dados pessoais.
        serializers: {
          req: (req: { id?: string; method?: string; url?: string }) => ({
            id: req.id,
            method: req.method,
            url: req.url?.split('?')[0],
          }),
          res: (res: { statusCode?: number }) => ({ statusCode: res.statusCode }),
        },
      },
    }),
  ],
})
export class LogsModule {}
