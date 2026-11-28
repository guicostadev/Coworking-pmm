import { Global, Module } from '@nestjs/common';
import { CriptoService } from './cripto.service.js';

@Global()
@Module({ providers: [CriptoService], exports: [CriptoService] })
export class CriptoModule {}
