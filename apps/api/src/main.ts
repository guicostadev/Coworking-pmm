import 'reflect-metadata';
import { criarApp } from './app.factory.js';

const app = await criarApp();
await app.listen(Number(process.env.PORT ?? 3001), '0.0.0.0');
