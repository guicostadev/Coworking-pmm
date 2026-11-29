import {
  autorizacaoImagemSchema,
  consultaRequisicoesSchema,
  consultaSemImagemSchema,
  exportacaoQuerySchema,
  novaRequisicaoSchema,
} from '@coworking/contratos';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { Permissoes } from '../../comum/permissoes/politica.js';
import { analisar } from '../../comum/validacao.js';
import { LgpdService } from './lgpd.service.js';

@Controller()
export class LgpdController {
  constructor(private readonly servico: LgpdService) {}

  @Permissoes('consultar_situacao')
  @Get('pessoas/:id/autorizacao-imagem')
  imagem(@Param('id') id: string) {
    return this.servico.imagemDaPessoa(id);
  }

  @Permissoes('registrar_autorizacao_imagem')
  @Post('pessoas/:id/autorizacao-imagem')
  autorizarImagem(@Param('id') id: string, @Body() corpo: unknown, @Req() req: Request) {
    return this.servico.autorizarImagem(
      id,
      analisar(autorizacaoImagemSchema, corpo).data,
      req.servidor!.id,
    );
  }

  @Permissoes('registrar_autorizacao_imagem')
  @Delete('pessoas/:id/autorizacao-imagem')
  @HttpCode(200)
  revogarImagem(@Param('id') id: string, @Req() req: Request) {
    return this.servico.revogarImagem(id, req.servidor!.id);
  }

  @Permissoes('consultar_situacao')
  @Get('lgpd/imagem/nao-autorizam')
  naoAutorizam(@Query() consulta: unknown) {
    const { pagina, tamanho } = analisar(consultaSemImagemSchema, consulta);
    return this.servico.naoAutorizam(pagina, tamanho);
  }

  @Permissoes('exportar_dados_pessoais')
  @Post('requisicoes-dados')
  registrarRequisicao(@Body() corpo: unknown, @Req() req: Request) {
    return this.servico.registrarRequisicao(
      analisar(novaRequisicaoSchema, corpo),
      req.servidor!.id,
    );
  }

  @Permissoes('exportar_dados_pessoais')
  @Get('requisicoes-dados')
  requisicoes(@Query() consulta: unknown) {
    return this.servico.requisicoesDaPessoa(analisar(consultaRequisicoesSchema, consulta).pessoaId);
  }

  @Permissoes('exportar_dados_pessoais')
  @Get('pessoas/:id/exportacao')
  async exportar(
    @Param('id') id: string,
    @Query() consulta: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { requisicao } = analisar(exportacaoQuerySchema, consulta);
    const documento = await this.servico.exportar(id, requisicao, req.servidor!.id);
    res.setHeader('Content-Disposition', `attachment; filename="dados-pessoais-${id}.json"`);
    return documento;
  }
}
