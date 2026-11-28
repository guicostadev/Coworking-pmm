import { Global, Module } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { EuController } from './eu.controller.js';
import { LoginController } from './login.controller.js';
import { ServidoresContaService } from './servidores-conta.service.js';

@Global()
@Module({
  controllers: [LoginController, EuController],
  providers: [AuthService, ServidoresContaService],
  exports: [AuthService, ServidoresContaService],
})
export class AuthModule {}
