import 'reflect-metadata';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { Logger } from 'nestjs-pino';
import { LogsModule } from './comum/logs/logs.module.js';

/** Entrada do contêiner `worker`: mesma base do NestJS, sem HTTP. As rotinas entram com as stories. */
@Module({ imports: [LogsModule, ScheduleModule.forRoot()] })
class WorkerModule {}

const app = await NestFactory.createApplicationContext(WorkerModule, { bufferLogs: true });
app.useLogger(app.get(Logger));
app.get(Logger).log('worker iniciado');
