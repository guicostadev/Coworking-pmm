import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ArquivosModule } from './comum/arquivos/arquivos.module.js';
import { AuditoriaModule } from './comum/auditoria/auditoria.module.js';
import { FiltroDeErros } from './comum/erros/filtro-erros.js';
import { LogsModule } from './comum/logs/logs.module.js';
import { NotificacoesModule } from './comum/notificacoes/notificacoes.module.js';
import { SessaoGuard } from './comum/permissoes/sessao.guard.js';
import { PrismaModule } from './comum/prisma/prisma.module.js';
import { CoworkingModule } from './modulos/coworking/coworking.module.js';
import { EditaisModule } from './modulos/editais/editais.module.js';
import { AuthModule } from './modulos/auth/auth.module.js';
import { SaudeController } from './saude/saude.controller.js';

@Module({
  imports: [
    LogsModule,
    PrismaModule,
    AuditoriaModule,
    NotificacoesModule,
    ArquivosModule,
    AuthModule,
    CoworkingModule,
    EditaisModule,
  ],
  controllers: [SaudeController],
  providers: [
    { provide: APP_GUARD, useClass: SessaoGuard }, // nega por padrão; cada rota declara a política
    { provide: APP_FILTER, useClass: FiltroDeErros },
  ],
})
export class AppModule {}
