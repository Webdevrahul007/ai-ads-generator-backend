import type { EnvConfig } from './env.schema';

export interface AppConfig {
  nodeEnv: EnvConfig['NODE_ENV'];
  port: number;
  appUrl: string;
  frontendUrl: string;
  apiPrefix: string;
  logLevel: EnvConfig['LOG_LEVEL'];
}

export interface AuthConfig {
  accessSecret: string;
  accessTtl: string;
  refreshSecret: string;
  refreshTtlDefault: string;
  refreshTtlRemember: string;
  tokenEncryptionKey: string;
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

export function buildTypedConfig(env: EnvConfig) {
  return {
    app: {
      nodeEnv: env.NODE_ENV,
      port: env.PORT,
      appUrl: env.APP_URL,
      frontendUrl: env.FRONTEND_URL,
      apiPrefix: env.API_PREFIX,
      logLevel: env.LOG_LEVEL,
    } satisfies AppConfig,
    auth: {
      accessSecret: env.JWT_ACCESS_SECRET,
      accessTtl: env.JWT_ACCESS_TTL,
      refreshSecret: env.JWT_REFRESH_SECRET,
      refreshTtlDefault: env.JWT_REFRESH_TTL_DEFAULT,
      refreshTtlRemember: env.JWT_REFRESH_TTL_REMEMBER,
      tokenEncryptionKey: env.TOKEN_ENCRYPTION_KEY,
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
  };
}
