import { Module } from '@nestjs/common';
import { EditaisModule } from '../editais/editais.module.js';
import { PessoasModule } from '../pessoas/pessoas.module.js';
import { AutorizacoesController } from './autorizacoes.controller.js';
import { AutorizacoesRepository } from './autorizacoes.repository.js';
import { AutorizacoesService } from './autorizacoes.service.js';
import { SituacaoService } from './situacao.service.js';

@Module({
  imports: [EditaisModule, PessoasModule],
  controllers: [AutorizacoesController],
  providers: [AutorizacoesService, AutorizacoesRepository, SituacaoService],
  exports: [AutorizacoesService],
})
export class AutorizacoesModule {}
