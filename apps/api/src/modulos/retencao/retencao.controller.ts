import { regraRetencaoSchema, tipoRetencaoSchema } from '@coworking/contratos';
import { Body, Controller, Get, Param, Put, Req } from '@nestjs/common';
import type { Request } from 'express';
import { Permissoes } from '../../comum/permissoes/politica.js';
import { analisar } from '../../comum/validacao.js';
import { RetencaoService } from './retencao.service.js';

@Controller('retencao/regras')
export class RetencaoController {
  constructor(private readonly servico: RetencaoService) {}

  @Permissoes('configurar_retencao')
  @Get()
  listar() {
    return this.servico.listarRegras();
  }

  @Permissoes('configurar_retencao')
  @Put(':tipo')
  atualizar(@Param('tipo') tipo: string, @Body() corpo: unknown, @Req() req: Request) {
    return this.servico.atualizarRegra(
      analisar(tipoRetencaoSchema, tipo),
      analisar(regraRetencaoSchema, corpo),
      req.servidor!.id,
    );
  }
}
