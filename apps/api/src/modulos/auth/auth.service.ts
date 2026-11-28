import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../comum/prisma/prisma.service.js';
import { criarAuth, type Auth } from './auth.config.js';

/** Guarda a instância única do Better Auth e a entrega aos controladores e guards. */
@Injectable()
export class AuthService {
  readonly auth: Auth;

  constructor(prisma: PrismaService) {
    this.auth = criarAuth(prisma);
  }
}
