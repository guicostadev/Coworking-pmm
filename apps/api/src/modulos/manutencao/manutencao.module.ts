import { Module } from '@nestjs/common';
import { ManutencaoRepository } from './manutencao.repository.js';
import { ManutencaoService } from './manutencao.service.js';

@Module({ providers: [ManutencaoService, ManutencaoRepository], exports: [ManutencaoService] })
export class ManutencaoModule {}
