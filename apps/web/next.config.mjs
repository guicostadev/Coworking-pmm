import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  // Raiz do monorepo: o servidor standalone fica em apps/web/server.js (docker/web.Dockerfile).
  outputFileTracingRoot: raiz,
  poweredByHeader: false,
  // Os contratos são TypeScript compilado do monorepo.
  transpilePackages: ['@coworking/contratos'],
};
export default nextConfig;
