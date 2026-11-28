import 'reflect-metadata';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { Logger } from 'nestjs-pino';
import { ArquivosModule } from './comum/arquivos/arquivos.module.js';
import { AuditoriaModule } from './comum/auditoria/auditoria.module.js';
import { LogsModule } from './comum/logs/logs.module.js';
import { NotificacoesModule } from './comum/notificacoes/notificacoes.module.js';
import { PrismaModule } from './comum/prisma/prisma.module.js';

/**
 * Entrada do contêiner `worker`: mesma base do NestJS, sem HTTP, com banco, auditoria, arquivos e
 * notificações disponíveis. As rotinas agendadas (`@Cron`) entram aqui com cada story (prazos,
 * retenção, lembretes); por ora a lista está vazia.
 */
@Module({
  imports: [
    LogsModule,
    PrismaModule,
    AuditoriaModule,
    NotificacoesModule,
    ArquivosModule,
    ScheduleModule.forRoot(),
  ],
  providers: [],
})
class WorkerModule {}

const app = await NestFactory.createApplicationContext(WorkerModule, { bufferLogs: true });
app.useLogger(app.get(Logger));
app.get(Logger).log('worker iniciado');
