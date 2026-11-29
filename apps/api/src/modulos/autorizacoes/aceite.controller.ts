import {
  aceiteSeiSchema,
  confirmacaoAceiteTerminalSchema,
  decisaoAceiteSchema,
} from '@coworking/contratos';
import { Body, Controller, HttpCode, Param, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { Permissoes } from '../../comum/permissoes/politica.js';
import { analisar } from '../../comum/validacao.js';
import { AceiteService } from './aceite.service.js';

@Controller()
export class AceiteController {
  constructor(private readonly servico: AceiteService) {}

  /** Envia o código por e-mail e devolve as versões vigentes e o `textoHash`. */
  @Permissoes('registrar_aceite_terminal')
  @Post('indicacoes/:id/aceite-terminal/inicio')
  @HttpCode(200)
  iniciar(@Param('id') id: string, @Req() req: Request) {
    return this.servico.iniciarTerminal(id, req.servidor!.id);
  }

  @Permissoes('registrar_aceite_terminal')
  @Post('indicacoes/:id/aceite-terminal/confirmacao')
  confirmar(@Param('id') id: string, @Body() corpo: unknown, @Req() req: Request) {
    return this.servico.confirmarTerminal(
      id,
      analisar(confirmacaoAceiteTerminalSchema, corpo),
      req.servidor!.id,
      req.ip,
    );
  }

  @Permissoes('registrar_aceite_terminal')
  @Post('indicacoes/:id/aceite-sei')
  registrarSei(@Param('id') id: string, @Body() corpo: unknown, @Req() req: Request) {
    return this.servico.registrarSei(
      id,
      analisar(aceiteSeiSchema, corpo).processoSei,
      req.servidor!.id,
      req.ip,
    );
  }

  @Permissoes('aprovar_aceite_sei')
  @Post('aceites/:id/decisao')
  @HttpCode(200)
  decidir(@Param('id') id: string, @Body() corpo: unknown, @Req() req: Request) {
    return this.servico.decidir(id, analisar(decisaoAceiteSchema, corpo), req.servidor!.id);
  }
}
