# One image for the API and the worker (ADR-007). Build from the repository root:
#   docker build -f apps/api/Dockerfile -t teacherhub-api .
# API (default): node dist/main.js    Worker: node dist/worker.js

FROM node:22-alpine AS base
WORKDIR /app
# npm workspaces need every manifest listed in the lockfile.
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/

FROM base AS deps
RUN npm ci --workspace apps/api --include-workspace-root

FROM deps AS build
COPY tsconfig.base.json ./
COPY apps/api apps/api
RUN npm run build --workspace apps/api

FROM base AS runtime
ENV NODE_ENV=production
RUN npm ci --omit=dev --workspace apps/api && npm cache clean --force
COPY --from=build /app/apps/api/dist apps/api/dist
WORKDIR /app/apps/api
USER node
CMD ["node", "dist/main.js"]
