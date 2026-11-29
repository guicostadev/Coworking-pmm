import { Module } from '@nestjs/common';
import { RetencaoController } from './retencao.controller.js';
import { RetencaoRepository } from './retencao.repository.js';
import { RetencaoService } from './retencao.service.js';

/** Regras e rotina de retenção; o worker agenda a rotina e a API expõe as regras. */
@Module({
  controllers: [RetencaoController],
  providers: [RetencaoService, RetencaoRepository],
  exports: [RetencaoService],
})
export class RetencaoModule {}
