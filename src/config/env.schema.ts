import { z } from 'zod';

const booleanFromEnv = z
  .union([z.boolean(), z.string()])
  .transform((val) => {
    if (typeof val === 'boolean') return val;
    const normalized = val.trim().toLowerCase();
    return normalized === 'true' || normalized === '1' || normalized === 'yes';
  });

export const envSchema = z
  .object({
    // App
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    APP_URL: z.string().url().default('http://localhost:3000'),
    FRONTEND_URL: z.string().url().default('http://localhost:3000'),
    API_PREFIX: z.string().min(1).default('v1'),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('debug'),

    // Auth & Crypto
    JWT_ACCESS_SECRET: z
      .string()
      .min(16)
      .default('dev-access-secret-replace-in-production-32chars'),
    JWT_ACCESS_TTL: z.string().default('15m'),
    JWT_REFRESH_SECRET: z
      .string()
      .min(16)
      .default('dev-refresh-secret-replace-in-production-32chars'),
    JWT_REFRESH_TTL_DEFAULT: z.string().default('7d'),
    JWT_REFRESH_TTL_REMEMBER: z.string().default('30d'),
    TOKEN_ENCRYPTION_KEY: z
      .string()
      .regex(/^[0-9a-fA-F]{64}$/, 'Must be a 64-char hex string (32 bytes)')
      .default('0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'),

    // MySQL
    MYSQL_HOST: z.string().min(1).default('127.0.0.1'),
    MYSQL_PORT: z.coerce.number().int().min(1).max(65535).default(3306),
    MYSQL_DATABASE: z.string().min(1).default('adcrex'),
    MYSQL_USER: z.string().min(1).default('adcrex'),
    MYSQL_PASSWORD: z.string().default('adcrex_dev_password'),
    MYSQL_POOL_SIZE: z.coerce.number().int().min(1).max(200).default(15),
    MYSQL_LOGGING: booleanFromEnv.default(false),

    // Redis
    REDIS_HOST: z.string().min(1).default('127.0.0.1'),
    REDIS_PORT: z.coerce.number().int().min(1).max(65535).default(6379),
    REDIS_PASSWORD: z.string().optional().default(''),
    REDIS_DB: z.coerce.number().int().min(0).max(15).default(0),
    REDIS_KEY_PREFIX: z.string().default('adcrex:dev:'),
    REDIS_TLS: booleanFromEnv.default(false),

    // Object Storage (S3 / Cloudflare R2)
    STORAGE_PROVIDER: z.enum(['s3', 'r2']).default('r2'),
    S3_REGION: z.string().min(1).default('auto'),
    S3_ENDPOINT: z.string().optional().default(''),
    S3_BUCKET: z.string().min(1).default('adcrex-media'),
    S3_ACCESS_KEY_ID: z.string().default('minioadmin'),
    S3_SECRET_ACCESS_KEY: z.string().default('minioadmin'),
    S3_FORCE_PATH_STYLE: booleanFromEnv.default(true),
    CDN_BASE_URL: z.string().optional().default(''),
    STORAGE_PRESIGN_EXPIRES_SEC: z.coerce.number().int().min(60).max(86400).default(900),
    STORAGE_MAX_UPLOAD_MB: z.coerce.number().int().min(1).max(500).default(100),

    // SSO & Admin Bootstrap
    GOOGLE_CLIENT_ID: z.string().optional().default(''),
    GOOGLE_CLIENT_SECRET: z.string().optional().default(''),
    GITHUB_CLIENT_ID: z.string().optional().default(''),
    GITHUB_CLIENT_SECRET: z.string().optional().default(''),
    APPLE_CLIENT_ID: z.string().optional().default(''),
    ADMIN_BOOTSTRAP_SECRET: z.string().optional().default(''),

    // AI & Render Providers
    NANO_BANANA_API_KEY: z.string().optional().default(''),
    FLUX_API_KEY: z.string().optional().default(''),
    FAL_AI_API_KEY: z.string().optional().default(''),
    SHOTSTACK_API_KEY: z.string().optional().default(''),
    SHOTSTACK_ENV: z.enum(['stage', 'v1']).default('stage'),
    HEYGEN_API_KEY: z.string().optional().default(''),
    CREATIFY_API_ID: z.string().optional().default(''),
    CREATIFY_API_KEY: z.string().optional().default(''),
    GEMINI_API_KEY: z.string().optional().default(''),

    // Workers & Circuit Breakers
    WORKER_ENABLED: booleanFromEnv.default(true),
    WORKER_CONCURRENCY: z.coerce.number().int().min(1).max(50).default(5),
    PROVIDER_CIRCUIT_FAILURE_THRESHOLD: z.coerce.number().int().min(1).max(50).default(5),
    PROVIDER_CIRCUIT_OPEN_MS: z.coerce.number().int().min(5000).max(600000).default(60000),

    // Stripe & Webhooks
    STRIPE_SECRET_KEY: z.string().optional().default(''),
    STRIPE_WEBHOOK_SECRET: z.string().optional().default(''),
    STRIPE_PRICE_STARTER_MONTHLY: z.string().optional().default(''),
    STRIPE_PRICE_STARTER_ANNUAL: z.string().optional().default(''),
    STRIPE_PRICE_GROWTH_MONTHLY: z.string().optional().default(''),
    STRIPE_PRICE_GROWTH_ANNUAL: z.string().optional().default(''),
    STRIPE_PRICE_AGENCY_MONTHLY: z.string().optional().default(''),
    STRIPE_PRICE_AGENCY_ANNUAL: z.string().optional().default(''),
    STRIPE_PAYG_METER_EVENT_NAME: z.string().min(1).default('adcrex_ai_credits'),
    SHOPIFY_WEBHOOK_SECRET: z.string().optional().default(''),

    // Social & Ad Account OAuth
    META_APP_ID: z.string().optional().default(''),
    META_APP_SECRET: z.string().optional().default(''),
    TIKTOK_CLIENT_KEY: z.string().optional().default(''),
    TIKTOK_CLIENT_SECRET: z.string().optional().default(''),
    YOUTUBE_CLIENT_ID: z.string().optional().default(''),
    YOUTUBE_CLIENT_SECRET: z.string().optional().default(''),
    LINKEDIN_CLIENT_ID: z.string().optional().default(''),
    LINKEDIN_CLIENT_SECRET: z.string().optional().default(''),
    PINTEREST_APP_ID: z.string().optional().default(''),
    PINTEREST_APP_SECRET: z.string().optional().default(''),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === 'production') {
      if (data.JWT_ACCESS_SECRET.startsWith('dev-')) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['JWT_ACCESS_SECRET'],
          message: 'Production requires a non-default JWT_ACCESS_SECRET',
        });
      }
      if (data.JWT_REFRESH_SECRET.startsWith('dev-')) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['JWT_REFRESH_SECRET'],
          message: 'Production requires a non-default JWT_REFRESH_SECRET',
        });
      }
      if (!data.MYSQL_PASSWORD) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['MYSQL_PASSWORD'],
          message: 'Production requires MYSQL_PASSWORD',
        });
      }
    }
  });

export type EnvConfig = z.infer<typeof envSchema>;

export function validateEnv(rawEnv: Record<string, unknown>): EnvConfig {
  const parsed = envSchema.safeParse(rawEnv);
  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${formatted}`);
  }
  return parsed.data;
}
