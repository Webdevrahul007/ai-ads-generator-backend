# Ai Ads Generator Backend (NestJS)

Scalable AI Ad Creation Studio backend built with **NestJS 11**, **TypeORM (MySQL 8.0)**, **Redis (`ioredis`)**, **BullMQ**, **S3 / Cloudflare R2**, **Stripe**, **Socket.IO / SSE**, and **OpenAPI + Scalar** interactive API documentation.

## Core Modules & Capabilities

- **Auth, Users & RBAC** (`src/modules/auth`, `src/modules/users`): JWT access/refresh session rotation, SSO exchange, password recovery, session management, system roles, and per-workspace RBAC (`viewer`, `editor`, `admin`).
- **Workspaces, Brand Kits & Products** (`src/modules/workspaces`): Multi-tenant organizations, team memberships, creative projects, brand identity kits (with URL metadata extraction), product catalog, and Shopify store sync.
- **AI Creative Studios & Media Library** (`src/modules/media-generation`, `src/modules/image-generation`, `src/modules/video-generation`, `src/modules/ugc-generation`, `src/modules/seo-content`): Unified 4-variant generation orchestration, image/video/UGC generation, Shotstack timeline rendering, creative library management, and password-protected public shares.
- **Competitor Intelligence & Social Publishing** (`src/modules/competitor`, `src/modules/social-publishing`): Competitor tracking, ad remixing, OAuth social account connections, and paid ad campaign publishing.
- **Providers, Queues & Realtime** (`src/modules/providers`, `src/modules/queues`, `src/modules/realtime`): Circuit-broken AI provider routing, BullMQ background workers with dead-letter retry policies, and tenant-scoped WebSocket + SSE job progress streams.
- **Billing, Storage & Webhooks** (`src/modules/billing`, `src/modules/storage`, `src/modules/webhooks`): Stripe subscriptions, credit top-ups, PAYG metering, PDF invoice generation, presigned S3/R2 asset uploads, and signed inbound webhooks (Stripe, AI providers, Shopify).
- **Platform Admin & Health** (`src/modules/admin`, `src/modules/health`): Admin bootstrap, provider circuit controls, DLQ replay, feature flags, system settings, and `/v1/health` readiness checks.

## Interactive API Documentation (OpenAPI + Scalar)

API documentation is generated automatically via `@nestjs/swagger` and served with `@scalar/nestjs-api-reference` in organized domain groups:

- **Interactive Reference UI:** `GET /docs`
- **OpenAPI 3 JSON Spec:** `GET /docs/openapi.json` (ready for Postman / Insomnia import)
- **Authentication:** Supports `Bearer` JWT tokens via the Scalar Authorize panel.
- **Environment Toggle:** Controlled via `API_DOCS_ENABLED` — enabled by default in `development`/`test`, and disabled by default in `production` unless `API_DOCS_ENABLED=true` is explicitly configured.

## Security & Reliability Controls

- **Environment & Secret Validation:** Zod startup schema (`src/config/env.schema.ts`) enforcing strong secrets, encrypted Redis TLS, and production webhook/storage safeguards.
- **Rate Limiting & DoS Protection:** Global `RateLimitGuard` with atomic Redis Lua counters, normalized client IP resolution (ignoring spoofable forwarded headers), strict `failClosed` production support on sensitive auth/admin endpoints, `1 MiB` parser limits, and HTTP header timeouts.
- **Outbound SSRF & File Safety:** Private-IP/DNS-rebinding SSRF validation (`src/common/security/ssrf.util.ts`), upload magic-byte + extension verification, and SVG XSS/XXE sanitization (`src/modules/storage`).
- **Webhook & Log Sanitization:** Signed HMAC/timestamp verification for inbound webhooks, Pino redaction rules for secret headers/body fields/query tokens (`src/common/security/log-redaction.util.ts`), and sanitized `/v1/health` responses.

## Local Setup

1. Start local MySQL 8.0, Redis 7, and MinIO:
   ```bash
   docker compose up -d
   ```
2. Copy environment variables:
   ```bash
   cp .env.example .env
   ```
3. Install dependencies, run migrations, and seed initial data:
   ```bash
   npm install
   npm run db:migrate
   npm run db:seed
   ```
4. Start the API server (or background worker):
   ```bash
   npm run start:dev
   npm run start:worker
   ```
5. Open interactive API docs at `http://localhost:3000/docs`.

## Scripts

- `npm run dev` / `npm run start:dev` — Run NestJS dev server with watch mode
- `npm run start:worker` — Start BullMQ background generation worker
- `npm run build` — Compile NestJS TypeScript build into `dist/`
- `npm run start` — Run compiled production server (`node dist/main.js`)
- `npm run lint` — TypeScript check (`tsc --noEmit`)
- `npm test` — Run all unit and sandbox E2E tests (`tsx --test "src/**/*.spec.ts"`)
- `npm run format` — Format source files with Prettier
- `npm run db:migrate` — Run TypeORM MySQL migrations
- `npm run db:migrate:revert` — Revert the latest TypeORM migration
- `npm run db:seed` — Seed providers, feature flags, pricing plans, and default settings
