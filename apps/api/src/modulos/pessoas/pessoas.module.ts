import { Module } from '@nestjs/common';
import { PessoasController } from './pessoas.controller.js';
import { PessoasRepository } from './pessoas.repository.js';
import { PessoasService } from './pessoas.service.js';

@Module({
  controllers: [PessoasController],
  providers: [PessoasService, PessoasRepository],
  exports: [PessoasService],
})
export class PessoasModule {}
