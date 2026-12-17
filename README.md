# AdCrex Backend (NestJS)

Scalable AI ad-generation platform backend built with NestJS, TypeORM (MySQL 8.0), Redis (`ioredis`), Pino structured logging, and S3/Cloudflare R2 storage.

## Phase 1 Foundation Included

- **Zod Environment Validation** (`src/config/env.schema.ts`)
- **Pino Logging & Request ID Tracing** (`src/common/logger/`, `src/common/middleware/request-id.middleware.ts`, `src/common/context/request-context.ts`, `src/common/filters/global-exception.filter.ts`)
- **MySQL 8.0 Schema & Seed** (`src/database/entities/`, `src/database/migrations/1734400000000-InitialSchema.ts`, `src/database/seeds/seed.ts`)
- **Redis Client & Distributed Locks** (`src/modules/redis/`)
- **S3 / Cloudflare R2 Storage** (`src/modules/storage/`)
- **Health Endpoint** (`GET /v1/health`)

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
4. Run the API or worker:
   ```bash
   npm run start:dev
   npm run start:worker
   ```

## Scripts

- `npm run build` — Compile NestJS TypeScript build into `dist/`
- `npm run lint` — TypeScript check (`tsc --noEmit`)
- `npm test` — Run unit tests (`tsx --test "src/**/*.spec.ts"`)
- `npm run db:migrate` — Run TypeORM MySQL migrations
- `npm run db:seed` — Seed `providers`, `provider_settings`, `feature_flags`, `pricing_plans`, and `admin_settings`
