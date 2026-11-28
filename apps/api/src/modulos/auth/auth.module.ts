import { Global, Module } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { EuController } from './eu.controller.js';
import { LoginController } from './login.controller.js';
import { LoginService } from './login.service.js';
import { ServidoresRepository } from './servidores.repository.js';
import { ServidoresService } from './servidores.service.js';
import { ServidoresContaService } from './servidores-conta.service.js';

@Global()
@Module({
  controllers: [LoginController, EuController],
  providers: [
    AuthService,
    LoginService,
    ServidoresRepository,
    ServidoresService,
    ServidoresContaService,
  ],
  exports: [AuthService, ServidoresService, ServidoresContaService],
})
export class AuthModule {}
