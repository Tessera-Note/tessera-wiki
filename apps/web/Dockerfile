FROM node:22-alpine AS deps
WORKDIR /app
RUN corepack enable

COPY .npmrc package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/editor-ext-svelte/package.json ./packages/editor-ext-svelte/
COPY apps/web/package.json ./apps/web/
RUN pnpm install --frozen-lockfile --prod=false

FROM deps AS build
COPY packages ./packages
COPY apps/web ./apps/web
RUN pnpm --filter @tessera/editor-ext build
RUN pnpm --filter @tessera/web build

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production

COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/packages ./packages
COPY --from=build /app/apps/web/node_modules ./apps/web/node_modules
COPY --from=build /app/apps/web/package.json ./apps/web/package.json
COPY --from=build /app/apps/web/build ./apps/web/build

EXPOSE 3000
CMD ["node", "apps/web/build/index.js"]
