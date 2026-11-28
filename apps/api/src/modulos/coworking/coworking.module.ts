import { Module } from '@nestjs/common';
import { CoworkingController } from './coworking.controller.js';
import { CoworkingService } from './coworking.service.js';

@Module({
  controllers: [CoworkingController],
  providers: [CoworkingService],
  exports: [CoworkingService],
})
export class CoworkingModule {}
