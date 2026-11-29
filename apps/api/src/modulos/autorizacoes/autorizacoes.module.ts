import { Global, Module, forwardRef } from '@nestjs/common';
import { EditaisModule } from '../editais/editais.module.js';
import { OrganizacoesModule } from '../organizacoes/organizacoes.module.js';
import { PessoasModule } from '../pessoas/pessoas.module.js';
import { AcessoPessoas } from '../pessoas/acesso-pessoas.js';
import { AcessoPessoasService } from './acesso-pessoas.service.js';
import { AceiteController } from './aceite.controller.js';
import { AceiteRepository } from './aceite.repository.js';
import { AceiteService } from './aceite.service.js';
import { AutorizacoesController } from './autorizacoes.controller.js';
import { AutorizacoesRepository } from './autorizacoes.repository.js';
import { AutorizacoesService } from './autorizacoes.service.js';
import { SituacaoService } from './situacao.service.js';

/**
 * Global só para o módulo de pessoas receber `AcessoPessoas` sem importar este módulo (que já
 * importa o de pessoas): a situação de acesso da busca vem daqui, a dependência fica de um lado só.
 */
@Global()
@Module({
  imports: [EditaisModule, PessoasModule, forwardRef(() => OrganizacoesModule)],
  controllers: [AutorizacoesController, AceiteController],
  providers: [
    AutorizacoesService,
    AutorizacoesRepository,
    SituacaoService,
    AceiteService,
    AceiteRepository,
    AcessoPessoasService,
    { provide: AcessoPessoas, useExisting: AcessoPessoasService },
  ],
  exports: [AutorizacoesService, AcessoPessoas],
})
export class AutorizacoesModule {}
