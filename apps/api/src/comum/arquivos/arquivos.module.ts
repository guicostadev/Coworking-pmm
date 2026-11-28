import { Global, Module } from '@nestjs/common';
import { ArquivosService } from './arquivos.service.js';

@Global()
@Module({ providers: [ArquivosService], exports: [ArquivosService] })
export class ArquivosModule {}
