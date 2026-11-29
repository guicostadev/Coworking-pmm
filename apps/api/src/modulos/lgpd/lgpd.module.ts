import { Module } from '@nestjs/common';
import { LgpdController } from './lgpd.controller.js';
import { LgpdRepository } from './lgpd.repository.js';
import { LgpdService } from './lgpd.service.js';

@Module({
  controllers: [LgpdController],
  providers: [LgpdService, LgpdRepository],
})
export class LgpdModule {}
