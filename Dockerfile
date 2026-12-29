# syntax=docker/dockerfile:1
# ==============================================================================
# KasaOS v1.0 — Open-Core POS, Client Portal & Double-Entry Accounting Platform
# Multi-stage Docker image serving Next.js 15 + Prisma SQLite on port 3100
# ==============================================================================

FROM node:20-alpine AS base
RUN apk add --no-cache libc6-compat openssl
RUN corepack enable && corepack prepare pnpm@latest --activate
WORKDIR /app

# 1. Install dependencies
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY prisma ./prisma
RUN pnpm install --frozen-lockfile

# 2. Generate Prisma Client & build Next.js production bundle
FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN mkdir -p /app/scripts
ENV NEXT_TELEMETRY_DISABLED=1
ENV DATABASE_URL="file:/app/data/kasa.db"
RUN pnpm db:generate
RUN pnpm build

# 3. Lean Production Runner on Port 3100
FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3100
ENV HOSTNAME="0.0.0.0"
ENV DATABASE_URL="file:/app/data/kasa.db"
ENV KASA_DEMO_MODE="false"
ENV KASA_AUTH_STRICT="false"

RUN mkdir -p /app/data

COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/pnpm-lock.yaml ./pnpm-lock.yaml
COPY --from=builder /app/pnpm-workspace.yaml ./pnpm-workspace.yaml
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/next.config.ts ./next.config.ts
COPY --from=builder /app/public ./public
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/scripts ./scripts
COPY --from=builder /app/src ./src
COPY --from=builder /app/.next ./.next

VOLUME ["/app/data"]
EXPOSE 3100

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://127.0.0.1:3100/api/health || wget --no-verbose --tries=1 --spider http://127.0.0.1:3100/launch || exit 1

# Push SQLite schema (and seed realistic Studio Kasa starter ledger on first boot only)
CMD ["sh", "-c", "if [ ! -f /app/data/kasa.db ]; then pnpm db:push && pnpm db:seed; else pnpm db:push; fi && pnpm start"]
