# Frontend Next.js (saída standalone). Contexto: raiz do repositório.
FROM node:22-alpine AS base
RUN corepack enable
WORKDIR /repo

FROM base AS build
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/contratos/package.json packages/contratos/
COPY apps/web/package.json apps/web/
RUN pnpm install --frozen-lockfile --filter @coworking/web...
COPY packages/contratos packages/contratos
COPY apps/web apps/web
RUN pnpm --filter @coworking/contratos build && pnpm --filter @coworking/web build

FROM node:22-alpine AS runtime
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
WORKDIR /app
COPY --from=build /repo/apps/web/.next/standalone ./
COPY --from=build /repo/apps/web/.next/static ./apps/web/.next/static
# O modo standalone não inclui public/: sem esta linha o logo, o JS e a simbologia do Design System dão 404.
COPY --from=build /repo/apps/web/public ./apps/web/public
USER node
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
