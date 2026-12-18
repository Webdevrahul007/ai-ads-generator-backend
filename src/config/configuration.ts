import type { EnvConfig } from './env.schema';

export interface AppConfig {
  nodeEnv: EnvConfig['NODE_ENV'];
  port: number;
  appUrl: string;
  frontendUrl: string;
  apiPrefix: string;
  apiDocsEnabled: boolean;
  logLevel: EnvConfig['LOG_LEVEL'];
}

export interface AuthConfig {
  accessSecret: string;
  accessTtl: string;
  refreshSecret: string;
  refreshTtlDefault: string;
  refreshTtlRemember: string;
  tokenEncryptionKey: string;
  adminBootstrapSecret: string;
  sso: {
    googleClientId: string;
    googleClientSecret: string;
    githubClientId: string;
    githubClientSecret: string;
    appleClientId: string;
  };
}

export interface MysqlConfig {
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
  poolSize: number;
  logging: boolean;
}

export interface RedisConfig {
  host: string;
  port: number;
  password: string;
  db: number;
  keyPrefix: string;
  tls: boolean;
}

export interface StorageConfig {
  provider: 's3' | 'r2';
  region: string;
  endpoint: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  forcePathStyle: boolean;
  cdnBaseUrl: string;
  presignExpiresSec: number;
  maxUploadBytes: number;
}

export interface ProvidersEnvConfig {
  nanoBananaApiKey: string;
  fluxApiKey: string;
  falAiApiKey: string;
  shotstackApiKey: string;
  shotstackEnv: 'stage' | 'v1';
  heygenApiKey: string;
  creatifyApiId: string;
  creatifyApiKey: string;
  geminiApiKey: string;
  circuitFailureThreshold: number;
  circuitOpenMs: number;
}

export interface WorkerConfig {
  enabled: boolean;
  concurrency: number;
}

export interface StripeConfig {
  secretKey: string;
  webhookSecret: string;
  paygMeterEventName: string;
  shopifyWebhookSecret: string;
  prices: {
    starterMonthly: string;
    starterAnnual: string;
    growthMonthly: string;
    growthAnnual: string;
    agencyMonthly: string;
    agencyAnnual: string;
  };
}

export interface SocialOAuthConfig {
  metaAppId: string;
  metaAppSecret: string;
  tiktokClientKey: string;
  tiktokClientSecret: string;
  youtubeClientId: string;
  youtubeClientSecret: string;
  linkedinClientId: string;
  linkedinClientSecret: string;
  pinterestAppId: string;
  pinterestAppSecret: string;
}

export function buildTypedConfig(env: EnvConfig) {
  return {
    app: {
      nodeEnv: env.NODE_ENV,
      port: env.PORT,
      appUrl: env.APP_URL,
      frontendUrl: env.FRONTEND_URL,
      apiPrefix: env.API_PREFIX,
      apiDocsEnabled: env.API_DOCS_ENABLED ?? env.NODE_ENV !== 'production',
      logLevel: env.LOG_LEVEL,
    } satisfies AppConfig,
    auth: {
      accessSecret: env.JWT_ACCESS_SECRET,
      accessTtl: env.JWT_ACCESS_TTL,
      refreshSecret: env.JWT_REFRESH_SECRET,
      refreshTtlDefault: env.JWT_REFRESH_TTL_DEFAULT,
      refreshTtlRemember: env.JWT_REFRESH_TTL_REMEMBER,
      tokenEncryptionKey: env.TOKEN_ENCRYPTION_KEY,
      adminBootstrapSecret: env.ADMIN_BOOTSTRAP_SECRET,
      sso: {
        googleClientId: env.GOOGLE_CLIENT_ID,
        googleClientSecret: env.GOOGLE_CLIENT_SECRET,
        githubClientId: env.GITHUB_CLIENT_ID,
        githubClientSecret: env.GITHUB_CLIENT_SECRET,
        appleClientId: env.APPLE_CLIENT_ID,
      },
    } satisfies AuthConfig,
    mysql: {
      host: env.MYSQL_HOST,
      port: env.MYSQL_PORT,
      database: env.MYSQL_DATABASE,
      user: env.MYSQL_USER,
      password: env.MYSQL_PASSWORD,
      poolSize: env.MYSQL_POOL_SIZE,
      logging: env.MYSQL_LOGGING,
    } satisfies MysqlConfig,
    redis: {
      host: env.REDIS_HOST,
      port: env.REDIS_PORT,
      password: env.REDIS_PASSWORD,
      db: env.REDIS_DB,
      keyPrefix: env.REDIS_KEY_PREFIX,
      tls: env.REDIS_TLS,
    } satisfies RedisConfig,
    storage: {
      provider: env.STORAGE_PROVIDER,
      region: env.S3_REGION,
      endpoint: env.S3_ENDPOINT,
      bucket: env.S3_BUCKET,
      accessKeyId: env.S3_ACCESS_KEY_ID,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY,
      forcePathStyle: env.S3_FORCE_PATH_STYLE,
      cdnBaseUrl: env.CDN_BASE_URL,
      presignExpiresSec: env.STORAGE_PRESIGN_EXPIRES_SEC,
      maxUploadBytes: env.STORAGE_MAX_UPLOAD_MB * 1024 * 1024,
    } satisfies StorageConfig,
    providers: {
      nanoBananaApiKey: env.NANO_BANANA_API_KEY,
      fluxApiKey: env.FLUX_API_KEY,
      falAiApiKey: env.FAL_AI_API_KEY,
      shotstackApiKey: env.SHOTSTACK_API_KEY,
      shotstackEnv: env.SHOTSTACK_ENV,
      heygenApiKey: env.HEYGEN_API_KEY,
      creatifyApiId: env.CREATIFY_API_ID,
      creatifyApiKey: env.CREATIFY_API_KEY,
      geminiApiKey: env.GEMINI_API_KEY,
      circuitFailureThreshold: env.PROVIDER_CIRCUIT_FAILURE_THRESHOLD,
      circuitOpenMs: env.PROVIDER_CIRCUIT_OPEN_MS,
    } satisfies ProvidersEnvConfig,
    worker: {
      enabled: env.WORKER_ENABLED,
      concurrency: env.WORKER_CONCURRENCY,
    } satisfies WorkerConfig,
    stripe: {
      secretKey: env.STRIPE_SECRET_KEY,
      webhookSecret: env.STRIPE_WEBHOOK_SECRET,
      paygMeterEventName: env.STRIPE_PAYG_METER_EVENT_NAME,
      shopifyWebhookSecret: env.SHOPIFY_WEBHOOK_SECRET,
      prices: {
        starterMonthly: env.STRIPE_PRICE_STARTER_MONTHLY,
        starterAnnual: env.STRIPE_PRICE_STARTER_ANNUAL,
        growthMonthly: env.STRIPE_PRICE_GROWTH_MONTHLY,
        growthAnnual: env.STRIPE_PRICE_GROWTH_ANNUAL,
        agencyMonthly: env.STRIPE_PRICE_AGENCY_MONTHLY,
        agencyAnnual: env.STRIPE_PRICE_AGENCY_ANNUAL,
      },
    } satisfies StripeConfig,
    socialOAuth: {
      metaAppId: env.META_APP_ID,
      metaAppSecret: env.META_APP_SECRET,
      tiktokClientKey: env.TIKTOK_CLIENT_KEY,
      tiktokClientSecret: env.TIKTOK_CLIENT_SECRET,
      youtubeClientId: env.YOUTUBE_CLIENT_ID,
      youtubeClientSecret: env.YOUTUBE_CLIENT_SECRET,
      linkedinClientId: env.LINKEDIN_CLIENT_ID,
      linkedinClientSecret: env.LINKEDIN_CLIENT_SECRET,
      pinterestAppId: env.PINTEREST_APP_ID,
      pinterestAppSecret: env.PINTEREST_APP_SECRET,
    } satisfies SocialOAuthConfig,
  };
}
