import {
  type ExcecaoDataEntrada,
  excecaoDataSchema,
  espacoSchema,
  feriadoSchema,
  novaConfiguracaoSchema,
  dataIsoSchema,
} from '@coworking/contratos';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { Permissoes } from '../../comum/permissoes/politica.js';
import { analisar } from '../../comum/validacao.js';
import { CoworkingService } from './coworking.service.js';

@Controller()
export class CoworkingController {
  constructor(private readonly servico: CoworkingService) {}

  @Permissoes('consultar_situacao')
  @Get('funcionamento')
  funcionamento(@Query('data') data?: string) {
    return this.servico.funcionamento(data ? analisar(dataIsoSchema, data) : undefined);
  }

  @Permissoes('configurar_coworking')
  @Post('funcionamento')
  definir(@Body() corpo: unknown, @Req() req: Request) {
    return this.servico.definirFuncionamento(
      analisar(novaConfiguracaoSchema, corpo),
      req.servidor!.id,
    );
  }

  @Permissoes('configurar_coworking')
  @Post('excecoes-data')
  excecao(@Body() corpo: unknown, @Req() req: Request) {
    const entrada: ExcecaoDataEntrada = analisar(excecaoDataSchema, corpo);
    return this.servico.criarExcecao(entrada, req.servidor!.id);
  }

  @Permissoes('consultar_situacao')
  @Get('espacos-trabalho')
  espacos() {
    return this.servico.listarEspacos();
  }

  @Permissoes('configurar_coworking')
  @Post('espacos-trabalho')
  criarEspaco(@Body() corpo: unknown, @Req() req: Request) {
    return this.servico.criarEspaco(analisar(espacoSchema, corpo), req.servidor!.id);
  }

  @Permissoes('configurar_coworking')
  @Put('espacos-trabalho/:id')
  alterarEspaco(@Param('id') id: string, @Body() corpo: unknown, @Req() req: Request) {
    return this.servico.alterarEspaco(id, analisar(espacoSchema, corpo), req.servidor!.id);
  }

  @Permissoes('consultar_situacao')
  @Get('feriados')
  feriados() {
    return this.servico.listarFeriados();
  }

  @Permissoes('configurar_coworking')
  @Post('feriados')
  criarFeriado(@Body() corpo: unknown, @Req() req: Request) {
    return this.servico.criarFeriado(analisar(feriadoSchema, corpo), req.servidor!.id);
  }

  @Permissoes('configurar_coworking')
  @Delete('feriados/:id')
  @HttpCode(204)
  async removerFeriado(@Param('id') id: string, @Req() req: Request) {
    await this.servico.removerFeriado(id, req.servidor!.id);
  }
}
