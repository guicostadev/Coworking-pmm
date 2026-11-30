import {
  consultaAutorizacoesSchema,
  consultaAVencerSchema,
  decisaoIndicacaoSchema,
  desistenciaSchema,
  novaAutorizacaoSchema,
  novaIndicacaoSchema,
  renovacaoSchema,
  revisaoModalidadeSchema,
  situacaoPorCpfSchema,
  substituicaoSchema,
} from '@coworking/contratos';
import { Body, Controller, Get, HttpCode, Param, Post, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { Permissoes } from '../../comum/permissoes/politica.js';
import { analisar } from '../../comum/validacao.js';
import { AutorizacoesService } from './autorizacoes.service.js';
import { MudancasService } from './mudancas.service.js';
import { SituacaoService } from './situacao.service.js';

@Controller()
export class AutorizacoesController {
  constructor(
    private readonly servico: AutorizacoesService,
    private readonly situacao: SituacaoService,
    private readonly mudancas: MudancasService,
  ) {}

  @Permissoes('emitir_autorizacao')
  @Post('autorizacoes')
  emitir(@Body() corpo: unknown, @Req() req: Request) {
    return this.servico.emitir(analisar(novaAutorizacaoSchema, corpo), req.servidor!.id);
  }

  /** Antes de `autorizacoes/:id`, para a rota fixa não ser lida como um id. */
  @Permissoes('aprovar_mudanca_autorizacao')
  @Get('autorizacoes/a-vencer')
  aVencer(@Query() consulta: unknown) {
    return this.mudancas.aVencer(analisar(consultaAVencerSchema, consulta).dias);
  }

  /** Rotas fixas antes de `autorizacoes/:id`. */
  @Permissoes('consultar_situacao')
  @Get('autorizacoes')
  listar(@Query() consulta: unknown) {
    return this.servico.listar(analisar(consultaAutorizacoesSchema, consulta));
  }

  /** Editais e ações em vigor para emitir: leitura pela permissão de quem emite (`gerir_editais_acoes` não é dela). */
  @Permissoes('emitir_autorizacao')
  @Get('autorizacoes/opcoes')
  opcoes() {
    return this.servico.opcoesDeEmissao();
  }

  @Permissoes('consultar_situacao')
  @Get('autorizacoes/:id')
  obter(@Param('id') id: string) {
    return this.servico.obter(id);
  }

  @Permissoes('emitir_autorizacao')
  @Post('autorizacoes/:id/indicacoes')
  indicar(@Param('id') id: string, @Body() corpo: unknown, @Req() req: Request) {
    return this.servico.indicar(id, analisar(novaIndicacaoSchema, corpo), req.servidor!.id);
  }

  @Permissoes('aprovar_indicacao')
  @Post('indicacoes/:id/decisao')
  @HttpCode(200)
  decidir(@Param('id') id: string, @Body() corpo: unknown, @Req() req: Request) {
    return this.servico.decidir(id, analisar(decisaoIndicacaoSchema, corpo), req.servidor!.id);
  }

  @Permissoes('consultar_situacao')
  @Get('pessoas/:id/situacao')
  situacaoDaPessoa(@Param('id') id: string) {
    return this.situacao.porPessoa(id);
  }

  /** CPF no corpo, nunca na URL (FR-014). */
  @Permissoes('consultar_situacao')
  @Post('situacao/por-cpf')
  @HttpCode(200)
  situacaoPorCpf(@Body() corpo: unknown) {
    return this.situacao.porCpf(analisar(situacaoPorCpfSchema, corpo).cpf);
  }

  @Permissoes('aprovar_mudanca_autorizacao')
  @Post('autorizacoes/:id/revisao-modalidade')
  revisar(@Param('id') id: string, @Body() corpo: unknown, @Req() req: Request) {
    return this.mudancas.revisarModalidade(
      id,
      analisar(revisaoModalidadeSchema, corpo),
      req.servidor!.id,
    );
  }

  @Permissoes('aprovar_mudanca_autorizacao')
  @Post('autorizacoes/:id/renovacao')
  renovar(@Param('id') id: string, @Body() corpo: unknown, @Req() req: Request) {
    return this.mudancas.renovar(id, analisar(renovacaoSchema, corpo), req.servidor!.id);
  }

  @Permissoes('aprovar_mudanca_autorizacao')
  @Post('indicacoes/:id/substituicao')
  @HttpCode(200)
  substituir(@Param('id') id: string, @Body() corpo: unknown, @Req() req: Request) {
    return this.mudancas.substituir(id, analisar(substituicaoSchema, corpo), req.servidor!.id);
  }

  @Permissoes('aprovar_mudanca_autorizacao')
  @Post('autorizacoes/:id/desistencia')
  @HttpCode(200)
  desistir(@Param('id') id: string, @Body() corpo: unknown, @Req() req: Request) {
    return this.mudancas.desistir(id, analisar(desistenciaSchema, corpo), req.servidor!.id);
  }
}
