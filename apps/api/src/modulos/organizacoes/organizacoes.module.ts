import { Module, forwardRef } from '@nestjs/common';
import { AutorizacoesModule } from '../autorizacoes/autorizacoes.module.js';
import { PessoasModule } from '../pessoas/pessoas.module.js';
import { OrganizacoesController } from './organizacoes.controller.js';
import { OrganizacoesRepository } from './organizacoes.repository.js';
import { OrganizacoesService } from './organizacoes.service.js';

@Module({
  imports: [PessoasModule, forwardRef(() => AutorizacoesModule)],
  exports: [OrganizacoesService],
  controllers: [OrganizacoesController],
  providers: [OrganizacoesService, OrganizacoesRepository],
})
export class OrganizacoesModule {}
