import { Module } from '@nestjs/common';
import { LogAuditoriaController } from './log-auditoria.controller.js';
import { LogAuditoriaRepository } from './log-auditoria.repository.js';

@Module({
  controllers: [LogAuditoriaController],
  providers: [LogAuditoriaRepository],
})
export class LogAuditoriaModule {}
