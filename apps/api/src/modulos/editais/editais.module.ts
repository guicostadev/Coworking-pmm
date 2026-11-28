import { Module } from '@nestjs/common';
import { CoworkingModule } from '../coworking/coworking.module.js';
import { EditaisController } from './editais.controller.js';
import { EditaisService } from './editais.service.js';

@Module({
  imports: [CoworkingModule],
  controllers: [EditaisController],
  providers: [EditaisService],
})
export class EditaisModule {}
