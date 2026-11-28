import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { SeedModule } from './seed/seed.module.js';
import { SeedService } from './seed/seed.service.js';

/** `pnpm --filter @coworking/api db:seed` (após `build`): carga inicial de homologação. */
const app = await NestFactory.createApplicationContext(SeedModule, { logger: ['log', 'error'] });
try {
  await app.get(SeedService).semear();
} finally {
  await app.close();
}
