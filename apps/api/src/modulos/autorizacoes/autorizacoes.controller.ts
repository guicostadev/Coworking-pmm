import {
  decisaoIndicacaoSchema,
  novaAutorizacaoSchema,
  novaIndicacaoSchema,
  situacaoPorCpfSchema,
} from '@coworking/contratos';
import { Body, Controller, Get, HttpCode, Param, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { Permissoes } from '../../comum/permissoes/politica.js';
import { analisar } from '../../comum/validacao.js';
import { AutorizacoesService } from './autorizacoes.service.js';
import { SituacaoService } from './situacao.service.js';

@Controller()
export class AutorizacoesController {
  constructor(
    private readonly servico: AutorizacoesService,
    private readonly situacao: SituacaoService,
  ) {}

  @Permissoes('emitir_autorizacao')
  @Post('autorizacoes')
  emitir(@Body() corpo: unknown, @Req() req: Request) {
    return this.servico.emitir(analisar(novaAutorizacaoSchema, corpo), req.servidor!.id);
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
}
