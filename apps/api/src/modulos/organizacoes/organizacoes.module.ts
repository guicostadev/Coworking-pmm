import { Module } from '@nestjs/common';
import { PessoasModule } from '../pessoas/pessoas.module.js';
import { OrganizacoesController } from './organizacoes.controller.js';
import { OrganizacoesRepository } from './organizacoes.repository.js';
import { OrganizacoesService } from './organizacoes.service.js';

@Module({
  imports: [PessoasModule],
  controllers: [OrganizacoesController],
  providers: [OrganizacoesService, OrganizacoesRepository],
})
export class OrganizacoesModule {}
