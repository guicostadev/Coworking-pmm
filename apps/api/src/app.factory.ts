import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module.js';
import { ambienteAtual } from './comum/config/ambiente.js';

export const PREFIXO_API = 'api/v1';

/** Monta a aplicação HTTP. Usada pelo `main.ts` e pelos testes de contrato. */
export async function criarApp(): Promise<NestExpressApplication> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: true });
  app.useLogger(app.get(Logger));
  app.use(helmet());
  app.setGlobalPrefix(PREFIXO_API);
  app.disable('x-powered-by');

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
