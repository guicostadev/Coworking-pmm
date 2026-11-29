import { Global, Module } from '@nestjs/common';
import { EditaisModule } from '../editais/editais.module.js';
import { AcessoPessoas } from '../pessoas/acesso-pessoas.js';
import { PessoasModule } from '../pessoas/pessoas.module.js';
import { AceiteController } from './aceite.controller.js';
import { AceiteRepository } from './aceite.repository.js';
import { AceiteService } from './aceite.service.js';
import { AcessoPessoasService } from './acesso-pessoas.service.js';
import { AutorizacoesController } from './autorizacoes.controller.js';
import { AutorizacoesRepository } from './autorizacoes.repository.js';
import { AutorizacoesService } from './autorizacoes.service.js';
import { MudancasService } from './mudancas.service.js';
import { SituacaoService } from './situacao.service.js';

/**
 * Global só para o módulo de pessoas receber `AcessoPessoas` sem importar este módulo (que já
 * importa o de pessoas): a situação de acesso da busca vem daqui, a dependência fica de um lado só.
 */
@Global()
@Module({
  imports: [EditaisModule, PessoasModule],
  controllers: [AutorizacoesController, AceiteController],
  providers: [
    AutorizacoesService,
    AutorizacoesRepository,
    SituacaoService,
    AceiteService,
    AceiteRepository,
    MudancasService,
    AcessoPessoasService,
    { provide: AcessoPessoas, useExisting: AcessoPessoasService },
  ],
  exports: [AutorizacoesService, AcessoPessoas],
})
export class AutorizacoesModule {}
