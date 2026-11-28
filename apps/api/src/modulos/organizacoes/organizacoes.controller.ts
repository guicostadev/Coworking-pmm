import {
  atualizarOrganizacaoSchema,
  consultaBuscaSchema,
  fichaSchema,
  desligamentoSchema,
  novaOrganizacaoSchema,
  novoVinculoSchema,
} from '@coworking/contratos';
import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { Permissoes } from '../../comum/permissoes/politica.js';
import { analisar } from '../../comum/validacao.js';
import { OrganizacoesService } from './organizacoes.service.js';

@Controller('organizacoes')
export class OrganizacoesController {
  constructor(private readonly servico: OrganizacoesService) {}

  @Permissoes('cadastrar_pessoas')
  @Post()
  criar(@Body() corpo: unknown, @Req() req: Request) {
    return this.servico.criar(analisar(novaOrganizacaoSchema, corpo), req.servidor!.id);
  }

  @Permissoes('consultar_situacao')
  @Get()
  listar(@Query() consulta: unknown) {
    return this.servico.listar(analisar(consultaBuscaSchema, consulta));
  }

  @Permissoes('consultar_situacao')
  @Get(':id')
  obter(@Param('id') id: string, @Query('ficha') ficha: unknown, @Req() req: Request) {
    const completa = analisar(fichaSchema, ficha) === 'completa';
    const servidor = req.servidor!;
    return this.servico.obter(
      id,
      completa,
      servidor.permissoes.has('ver_ficha_completa'),
      servidor.id,
    );
  }

  @Permissoes('cadastrar_pessoas')
  @Patch(':id')
  atualizar(@Param('id') id: string, @Body() corpo: unknown, @Req() req: Request) {
    return this.servico.atualizar(
      id,
      analisar(atualizarOrganizacaoSchema, corpo),
      req.servidor!.id,
    );
  }

  @Permissoes('cadastrar_pessoas')
  @Post(':id/vinculos')
  vincular(@Param('id') id: string, @Body() corpo: unknown, @Req() req: Request) {
    return this.servico.vincular(id, analisar(novoVinculoSchema, corpo), req.servidor!.id);
  }

  @Permissoes('cadastrar_pessoas')
  @Post(':id/vinculos/:vinculoId/desligamento')
  @HttpCode(200)
  desligar(
    @Param('id') id: string,
    @Param('vinculoId') vinculoId: string,
    @Body() corpo: unknown,
    @Req() req: Request,
  ) {
    return this.servico.desligar(
      id,
      vinculoId,
      analisar(desligamentoSchema, corpo ?? {}),
      req.servidor!.id,
    );
  }
}
