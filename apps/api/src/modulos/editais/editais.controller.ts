import {
  acaoSchema,
  dataIsoSchema,
  documentoNormativoSchema,
  editalSchema,
  modalidadeSchema,
  programaSchema,
} from '@coworking/contratos';
import { Body, Controller, Get, Param, Post, Put, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { Permissoes } from '../../comum/permissoes/politica.js';
import { analisar } from '../../comum/validacao.js';
import { EditaisService } from './editais.service.js';

@Controller()
export class EditaisController {
  constructor(private readonly servico: EditaisService) {}

  @Permissoes('gerir_editais_acoes')
  @Get('programas')
  programas() {
    return this.servico.listarProgramas();
  }
  @Permissoes('gerir_editais_acoes')
  @Post('programas')
  criarPrograma(@Body() c: unknown, @Req() r: Request) {
    return this.servico.criarPrograma(analisar(programaSchema, c), r.servidor!.id);
  }
  @Permissoes('gerir_editais_acoes')
  @Put('programas/:id')
  alterarPrograma(@Param('id') id: string, @Body() c: unknown, @Req() r: Request) {
    return this.servico.alterarPrograma(id, analisar(programaSchema, c), r.servidor!.id);
  }

  @Permissoes('gerir_editais_acoes')
  @Get('editais')
  editais() {
    return this.servico.listarEditais();
  }
  @Permissoes('gerir_editais_acoes')
  @Get('editais/:id')
  edital(@Param('id') id: string) {
    return this.servico.obterEdital(id);
  }
  @Permissoes('gerir_editais_acoes')
  @Post('editais')
  criarEdital(@Body() c: unknown, @Req() r: Request) {
    return this.servico.criarEdital(analisar(editalSchema, c), r.servidor!.id);
  }
  @Permissoes('gerir_editais_acoes')
  @Put('editais/:id')
  alterarEdital(@Param('id') id: string, @Body() c: unknown, @Req() r: Request) {
    return this.servico.alterarEdital(id, analisar(editalSchema, c), r.servidor!.id);
  }

  @Permissoes('gerir_editais_acoes')
  @Post('editais/:id/modalidades')
  criarModalidade(@Param('id') id: string, @Body() c: unknown, @Req() r: Request) {
    return this.servico.criarModalidade(id, analisar(modalidadeSchema, c), r.servidor!.id);
  }
  @Permissoes('gerir_editais_acoes')
  @Put('editais/:id/modalidades/:mid')
  alterarModalidade(
    @Param('id') id: string,
    @Param('mid') mid: string,
    @Body() c: unknown,
    @Req() r: Request,
  ) {
    return this.servico.alterarModalidade(id, mid, analisar(modalidadeSchema, c), r.servidor!.id);
  }

  @Permissoes('gerir_editais_acoes')
  @Get('acoes')
  acoes() {
    return this.servico.listarAcoes();
  }
  @Permissoes('gerir_editais_acoes')
  @Post('acoes')
  criarAcao(@Body() c: unknown, @Req() r: Request) {
    return this.servico.criarAcao(analisar(acaoSchema, c), r.servidor!.id);
  }
  @Permissoes('gerir_editais_acoes')
  @Put('acoes/:id')
  alterarAcao(@Param('id') id: string, @Body() c: unknown, @Req() r: Request) {
    return this.servico.alterarAcao(id, analisar(acaoSchema, c), r.servidor!.id);
  }

  @Permissoes('consultar_situacao')
  @Get('documentos-normativos/vigentes')
  vigentes(@Query('data') data?: string) {
    return this.servico.vigentes(data ? analisar(dataIsoSchema, data) : undefined);
  }
  @Permissoes('gerir_editais_acoes')
  @Post('documentos-normativos')
  criarDocumento(@Body() c: unknown, @Req() r: Request) {
    return this.servico.criarDocumento(analisar(documentoNormativoSchema, c), r.servidor!.id);
  }
}
