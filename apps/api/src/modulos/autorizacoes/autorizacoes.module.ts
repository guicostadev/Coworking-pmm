import { Module, forwardRef } from '@nestjs/common';
import { EditaisModule } from '../editais/editais.module.js';
import { OrganizacoesModule } from '../organizacoes/organizacoes.module.js';
import { PessoasModule } from '../pessoas/pessoas.module.js';
import { AutorizacoesController } from './autorizacoes.controller.js';
import { AutorizacoesRepository } from './autorizacoes.repository.js';
import { AutorizacoesService } from './autorizacoes.service.js';
import { SituacaoService } from './situacao.service.js';

@Module({
  imports: [EditaisModule, PessoasModule, forwardRef(() => OrganizacoesModule)],
  controllers: [AutorizacoesController],
  providers: [AutorizacoesService, AutorizacoesRepository, SituacaoService],
  exports: [AutorizacoesService],
})
export class AutorizacoesModule {}
