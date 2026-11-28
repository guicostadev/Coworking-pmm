import { Module, type Type } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { toNodeHandler } from 'better-auth/node';
import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module.js';
import { ambienteAtual } from './comum/config/ambiente.js';
import { limiteDeLogin, protecaoCsrf } from './comum/seguranca/protecoes.js';
import { AuthService } from './modulos/auth/auth.service.js';

export const PREFIXO_API = 'api/v1';

/** Rotas de autenticação tratadas pelos nossos controladores (bloqueio, senha provisória). */
const ROTAS_PROPRIAS_DE_AUTH = new Set(['/sign-in/username', '/change-password']);

/** Monta a aplicação HTTP. Usada pelo `main.ts` e pelos testes de contrato. */
export async function criarApp(modulosExtras: Type[] = []): Promise<NestExpressApplication> {
  // `modulosExtras` existe para os testes acrescentarem rotas de apoio sem tocar no código real.
  @Module({ imports: [AppModule, ...modulosExtras] })
  class Raiz {}
  // bodyParser desligado: o Better Auth lê o corpo bruto; o JSON é ligado logo depois dele.
  const app = await NestFactory.create<NestExpressApplication>(Raiz, {
    bufferLogs: true,
    bodyParser: false,
    abortOnError: false, // falha de inicialização vira exceção (visível nos testes), não process.exit
  });
  app.useLogger(app.get(Logger));
  app.use(helmet());
  app.setGlobalPrefix(PREFIXO_API);
  app.disable('x-powered-by');
  app.set('trust proxy', 1); // um proxy reverso (nginx) na frente: `req.ip` é o do cliente
  app.use(`/${PREFIXO_API}`, protecaoCsrf());
  app.use(`/${PREFIXO_API}/auth/sign-in/username`, limiteDeLogin());

  const manipuladorAuth = toNodeHandler(app.get(AuthService).auth);
  app.use(`/${PREFIXO_API}/auth`, (req: Request, res: Response, next: NextFunction) => {
    if (ROTAS_PROPRIAS_DE_AUTH.has(req.path)) return next();
    void manipuladorAuth(req, res);
  });
  app.useBodyParser('json', { limit: '1mb' });

  // Documentação OpenAPI só fora de produção (contracts/api-rest.md).
  if (ambienteAtual() !== 'producao') {
    const config = new DocumentBuilder()
      .setTitle('Coworking Impulso Maringá — API')
      .setVersion('1')
      .build();
    SwaggerModule.setup(`${PREFIXO_API}/docs`, app, SwaggerModule.createDocument(app, config));
  }
  return app;
}
