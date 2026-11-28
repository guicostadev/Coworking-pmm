import { Controller, Get, Req } from '@nestjs/common';
import type { Request } from 'express';
import { Autenticado } from '../../comum/permissoes/politica.js';

@Controller('eu')
export class EuController {
  /** Servidor logado, perfis e permissões efetivas; o frontend filtra o menu por aqui. */
  @Autenticado()
  @Get()
  quemSou(@Req() req: Request) {
    const s = req.servidor!;
    return {
      id: s.id,
      nome: s.nome,
      usuario: s.usuario,
      email: s.email,
      deveTrocarSenha: s.deveTrocarSenha,
      perfis: s.perfis,
      permissoes: [...s.permissoes].sort(),
    };
  }
}
