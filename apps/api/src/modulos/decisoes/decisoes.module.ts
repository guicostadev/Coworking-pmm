import { Module } from '@nestjs/common';
import { CoworkingModule } from '../coworking/coworking.module.js';
import { DecisoesController } from './decisoes.controller.js';
import { DecisoesRepository } from './decisoes.repository.js';
import { DecisoesService } from './decisoes.service.js';

@Module({
  imports: [CoworkingModule],
  controllers: [DecisoesController],
  providers: [DecisoesService, DecisoesRepository],
})
export class DecisoesModule {}
