FROM node:22-slim AS deps

WORKDIR /app
RUN corepack enable

COPY .npmrc package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/editor-ext-svelte/package.json ./packages/editor-ext-svelte/
RUN pnpm install --frozen-lockfile --prod=false

FROM deps AS build
COPY packages ./packages
RUN pnpm --filter @tessera/editor-ext build

FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production

COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/packages ./packages
COPY services/collab ./services/collab

EXPOSE 3001
CMD ["sh", "-c", "exec node services/collab/src/server.js"]
