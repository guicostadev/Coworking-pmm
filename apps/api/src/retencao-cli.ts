import 'reflect-metadata';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ArquivosModule } from './comum/arquivos/arquivos.module.js';
import { AuditoriaModule } from './comum/auditoria/auditoria.module.js';
import { hojeIso } from './comum/config/ambiente.js';
import { LogsModule } from './comum/logs/logs.module.js';
import { PrismaModule } from './comum/prisma/prisma.module.js';
import { RetencaoModule } from './modulos/retencao/retencao.module.js';
import { RetencaoService } from './modulos/retencao/retencao.service.js';

/**
 * Executa a retenção uma vez, na hora (homologação e suporte): `pnpm --filter api worker:retencao`.
 * Respeita `APP_HOJE` para simular a data. A rotina diária (02:00) roda no worker.
 */
@Module({ imports: [LogsModule, PrismaModule, AuditoriaModule, ArquivosModule, RetencaoModule] })
class RetencaoCliModule {}

const app = await NestFactory.createApplicationContext(RetencaoCliModule, { logger: ['error'] });
try {
  const hoje = hojeIso();
  const r = await app.get(RetencaoService).aplicar(hoje);
  console.log(
    `Retenção em ${hoje}: ${r.pessoas} cadastro(s) anonimizado(s), ${r.termos} termo(s), ${r.arquivos} arquivo(s) apagado(s).`,
  );
} finally {
  await app.close();
}
