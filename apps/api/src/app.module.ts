import { Module } from '@nestjs/common';
import { LogsModule } from './comum/logs/logs.module.js';
import { SaudeController } from './saude/saude.controller.js';

@Module({
  imports: [LogsModule],
  controllers: [SaudeController],
})
export class AppModule {}
