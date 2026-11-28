# API NestJS e worker (mesma imagem; o comando muda). Contexto: raiz do repositório.
FROM node:22-alpine AS base
RUN corepack enable
WORKDIR /repo

FROM base AS build
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/contratos/package.json packages/contratos/
COPY apps/api/package.json apps/api/
RUN pnpm install --frozen-lockfile --filter @coworking/api...
COPY packages/contratos packages/contratos
COPY apps/api apps/api
RUN pnpm --filter @coworking/contratos build && pnpm --filter @coworking/api build
RUN pnpm --filter @coworking/api deploy --legacy --prod /out

# Alvo `migrar`: aplica as migrações (precisa do Prisma CLI, que fica fora da imagem de execução).
FROM build AS migrar
WORKDIR /repo/apps/api
CMD ["pnpm", "exec", "prisma", "migrate", "deploy"]

FROM node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /out ./
COPY --from=build /repo/apps/api/dist ./dist
RUN mkdir -p /dados/arquivos && chown node:node /dados/arquivos
USER node
EXPOSE 3001
CMD ["node", "dist/main.js"]
