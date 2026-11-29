import {
  novoServidorSchema,
  perfilEntradaSchema,
  perfisDoServidorSchema,
} from '@coworking/contratos';
import { Body, Controller, Get, HttpCode, Param, Patch, Post, Put, Req } from '@nestjs/common';
import type { Request } from 'express';
import { Permissoes } from '../../comum/permissoes/politica.js';
import { analisar } from '../../comum/validacao.js';
import { EquipeService } from './equipe.service.js';

@Controller()
export class EquipeController {
  constructor(private readonly servico: EquipeService) {}

  @Permissoes('gerir_servidores')
  @Get('servidores')
  listarServidores() {
    return this.servico.listarServidores();
  }

  @Permissoes('gerir_servidores')
  @Post('servidores')
  criarServidor(@Body() corpo: unknown, @Req() req: Request) {
    return this.servico.criarServidor(analisar(novoServidorSchema, corpo), req.servidor!.id);
  }

  @Permissoes('gerir_servidores')
  @Patch('servidores/:id/perfis')
  alterarPerfis(@Param('id') id: string, @Body() corpo: unknown, @Req() req: Request) {
    return this.servico.alterarPerfis(
      id,
      analisar(perfisDoServidorSchema, corpo).perfis,
      req.servidor!.id,
    );
  }

  @Permissoes('gerir_servidores')
  @Post('servidores/:id/desativacao')
  @HttpCode(200)
  desativar(@Param('id') id: string, @Req() req: Request) {
    return this.servico.desativar(id, req.servidor!.id);
  }

  @Permissoes('gerir_servidores')
  @Post('servidores/:id/reativacao')
  @HttpCode(200)
  reativar(@Param('id') id: string, @Req() req: Request) {
    return this.servico.reativar(id, req.servidor!.id);
  }

  @Permissoes('gerir_servidores')
  @Post('servidores/:id/redefinicao-senha')
  @HttpCode(200)
  redefinirSenha(@Param('id') id: string, @Req() req: Request) {
    return this.servico.redefinirSenha(id, req.servidor!.id);
  }

  @Permissoes('gerir_perfis')
  @Get('perfis')
  listarPerfis() {
    return this.servico.listarPerfis();
  }

  @Permissoes('gerir_perfis')
  @Post('perfis')
  criarPerfil(@Body() corpo: unknown, @Req() req: Request) {
    return this.servico.criarPerfil(analisar(perfilEntradaSchema, corpo), req.servidor!.id);
  }

  @Permissoes('gerir_perfis')
  @Put('perfis/:id')
  atualizarPerfil(@Param('id') id: string, @Body() corpo: unknown, @Req() req: Request) {
    return this.servico.atualizarPerfil(id, analisar(perfilEntradaSchema, corpo), req.servidor!.id);
  }
}
