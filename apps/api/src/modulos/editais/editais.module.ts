import { Module } from '@nestjs/common';
import { CoworkingModule } from '../coworking/coworking.module.js';
import { EditaisController } from './editais.controller.js';
import { EditaisRepository } from './editais.repository.js';
import { EditaisService } from './editais.service.js';

@Module({
  imports: [CoworkingModule],
  controllers: [EditaisController],
  providers: [EditaisService, EditaisRepository],
  exports: [EditaisService],
})
export class EditaisModule {}
