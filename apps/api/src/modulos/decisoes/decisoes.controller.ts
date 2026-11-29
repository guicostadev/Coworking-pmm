import {
  consultaDecisoesSchema,
  decisaoSchema,
  recursoSchema,
  resultadoRecursoSchema,
} from '@coworking/contratos';
import { Body, Controller, Get, HttpCode, Param, Post, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { Permissoes } from '../../comum/permissoes/politica.js';
import { analisar } from '../../comum/validacao.js';
import { DecisoesService } from './decisoes.service.js';

@Controller('decisoes')
export class DecisoesController {
  constructor(private readonly servico: DecisoesService) {}

  @Permissoes('registrar_decisao')
  @Post()
  registrar(@Body() corpo: unknown, @Req() req: Request) {
    return this.servico.registrar(analisar(decisaoSchema, corpo), req.servidor!.id);
  }

  @Permissoes('registrar_decisao')
  @Get()
  listar(@Query() consulta: unknown) {
    return this.servico.listar(analisar(consultaDecisoesSchema, consulta));
  }

  @Permissoes('registrar_decisao')
  @Post(':id/recurso')
  registrarRecurso(@Param('id') id: string, @Body() corpo: unknown, @Req() req: Request) {
    return this.servico.registrarRecurso(id, analisar(recursoSchema, corpo), req.servidor!.id);
  }

  @Permissoes('registrar_decisao')
  @Post(':id/recurso/resultado')
  @HttpCode(200)
  registrarResultado(@Param('id') id: string, @Body() corpo: unknown, @Req() req: Request) {
    return this.servico.registrarResultado(
      id,
      analisar(resultadoRecursoSchema, corpo),
      req.servidor!.id,
    );
  }
}
