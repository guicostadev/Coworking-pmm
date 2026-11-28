import { Module } from '@nestjs/common';
import { AppModule } from '../app.module.js';
import { SeedService } from './seed.service.js';

@Module({ imports: [AppModule], providers: [SeedService] })
export class SeedModule {}
