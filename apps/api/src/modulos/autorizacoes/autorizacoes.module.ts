import { Module, forwardRef } from '@nestjs/common';
import { EditaisModule } from '../editais/editais.module.js';
import { OrganizacoesModule } from '../organizacoes/organizacoes.module.js';
import { PessoasModule } from '../pessoas/pessoas.module.js';
import { AceiteController } from './aceite.controller.js';
import { AceiteRepository } from './aceite.repository.js';
import { AceiteService } from './aceite.service.js';
import { AutorizacoesController } from './autorizacoes.controller.js';
import { AutorizacoesRepository } from './autorizacoes.repository.js';
import { AutorizacoesService } from './autorizacoes.service.js';
import { SituacaoService } from './situacao.service.js';

@Module({
  imports: [EditaisModule, PessoasModule, forwardRef(() => OrganizacoesModule)],
  controllers: [AutorizacoesController, AceiteController],
  providers: [
    AutorizacoesService,
    AutorizacoesRepository,
    SituacaoService,
    AceiteService,
    AceiteRepository,
  ],
  exports: [AutorizacoesService],
})
export class AutorizacoesModule {}
