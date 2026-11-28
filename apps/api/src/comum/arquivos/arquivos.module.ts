import { Global, Module } from '@nestjs/common';
import { ArquivosRepository } from './arquivos.repository.js';
import { ArquivosService } from './arquivos.service.js';

@Global()
@Module({ providers: [ArquivosService, ArquivosRepository], exports: [ArquivosService] })
export class ArquivosModule {}
