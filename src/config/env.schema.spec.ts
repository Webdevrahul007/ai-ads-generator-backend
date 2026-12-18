import test from 'node:test';
import assert from 'node:assert/strict';
import { validateEnv } from './env.schema';

test('validateEnv applies safe development defaults when env is empty', () => {
  const cfg = validateEnv({});
  assert.equal(cfg.NODE_ENV, 'development');
  assert.equal(cfg.PORT, 3000);
  assert.equal(cfg.FRONTEND_URL, 'http://localhost:3000');
  assert.equal(cfg.MYSQL_PORT, 3306);
  assert.equal(cfg.REDIS_PORT, 6379);
  assert.equal(cfg.MYSQL_LOGGING, false);
  assert.equal(cfg.S3_FORCE_PATH_STYLE, true);
});

test('validateEnv coerces string booleans and numeric ports', () => {
  const cfg = validateEnv({
    PORT: '4100',
    MYSQL_LOGGING: 'true',
    REDIS_TLS: '1',
    S3_FORCE_PATH_STYLE: 'false',
  });
  assert.equal(cfg.PORT, 4100);
  assert.equal(cfg.MYSQL_LOGGING, true);
  assert.equal(cfg.REDIS_TLS, true);
  assert.equal(cfg.S3_FORCE_PATH_STYLE, false);
});

const VALID_PROD_ENV: Record<string, string> = {
  NODE_ENV: 'production',
  JWT_ACCESS_SECRET: 'prod-access-9f8e7d6c5b4a3210-alpha-bravo-charlie',
  JWT_REFRESH_SECRET: 'prod-refresh-0123456789abcdef-delta-echo-foxtrot',
  TOKEN_ENCRYPTION_KEY: 'a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90',
  MYSQL_PASSWORD: 'Strong-Prod-Mysql-Password-98765!',
  REDIS_PASSWORD: 'Strong-Prod-Redis-Password-12345!',
  REDIS_TLS: 'true',
  STRIPE_WEBHOOK_SECRET: 'whsec_prod_valid_secret_value_abcdef123456',
  S3_ACCESS_KEY_ID: 'prod-r2-access-key-id',
  S3_SECRET_ACCESS_KEY: 'prod-r2-secret-access-key-value',
};

test('validateEnv rejects short JWT secrets (<32 chars) in all environments', () => {
  assert.throws(
    () =>
      validateEnv({
        NODE_ENV: 'development',
        JWT_ACCESS_SECRET: 'short-secret-under-32',
      }),
    /JWT_ACCESS_SECRET must be at least 32 characters/,
  );
  assert.throws(
    () =>
      validateEnv({
        NODE_ENV: 'development',
        JWT_REFRESH_SECRET: 'short-secret-under-32',
      }),
    /JWT_REFRESH_SECRET must be at least 32 characters/,
  );
});

test('validateEnv rejects default/weak secrets, missing Stripe webhook secret, and insecure Redis in production', () => {
  // 1. Default secrets fail
  assert.throws(
    () =>
      validateEnv({
        NODE_ENV: 'production',
        MYSQL_PASSWORD: '',
      }),
    /JWT_ACCESS_SECRET/,
  );

  // 2. Placeholder / low-entropy / identical JWT secrets fail
  assert.throws(
    () =>
      validateEnv({
        ...VALID_PROD_ENV,
        JWT_ACCESS_SECRET: 'change-me-access-secret-min-32-chars',
      }),
    /JWT_ACCESS_SECRET/,
  );
  assert.throws(
    () =>
      validateEnv({
        ...VALID_PROD_ENV,
        JWT_ACCESS_SECRET: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      }),
    /JWT_ACCESS_SECRET/,
  );
  assert.throws(
    () =>
      validateEnv({
        ...VALID_PROD_ENV,
        JWT_REFRESH_SECRET: VALID_PROD_ENV.JWT_ACCESS_SECRET,
      }),
    /distinct JWT_ACCESS_SECRET and JWT_REFRESH_SECRET/,
  );

  // 3. Default TOKEN_ENCRYPTION_KEY / MYSQL_PASSWORD / S3 credentials fail in production
  assert.throws(
    () =>
      validateEnv({
        ...VALID_PROD_ENV,
        TOKEN_ENCRYPTION_KEY: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
      }),
    /TOKEN_ENCRYPTION_KEY/,
  );
  assert.throws(
    () =>
      validateEnv({
        ...VALID_PROD_ENV,
        MYSQL_PASSWORD: 'adcrex_dev_password',
      }),
    /MYSQL_PASSWORD/,
  );
  assert.throws(
    () =>
      validateEnv({
        ...VALID_PROD_ENV,
        S3_SECRET_ACCESS_KEY: 'minioadmin',
      }),
    /S3\/R2 storage credentials/,
  );

  // 4. Missing or invalid STRIPE_WEBHOOK_SECRET fails in production
  assert.throws(
    () =>
      validateEnv({
        ...VALID_PROD_ENV,
        STRIPE_WEBHOOK_SECRET: '',
      }),
    /STRIPE_WEBHOOK_SECRET/,
  );
  assert.throws(
    () =>
      validateEnv({
        ...VALID_PROD_ENV,
        STRIPE_WEBHOOK_SECRET: 'whsec_test_placeholder_value_12345',
      }),
    /STRIPE_WEBHOOK_SECRET/,
  );

  // 5. Missing REDIS_PASSWORD or REDIS_TLS=false fails in production
  assert.throws(
    () =>
      validateEnv({
        ...VALID_PROD_ENV,
        REDIS_PASSWORD: '',
      }),
    /REDIS_PASSWORD/,
  );
  assert.throws(
    () =>
      validateEnv({
        ...VALID_PROD_ENV,
        REDIS_TLS: 'false',
      }),
    /REDIS_TLS=true/,
  );

  // 6. Weak configured ADMIN_BOOTSTRAP_SECRET fails while empty (disabled) is allowed
  assert.throws(
    () =>
      validateEnv({
        ...VALID_PROD_ENV,
        ADMIN_BOOTSTRAP_SECRET: 'change-me-bootstrap',
      }),
    /ADMIN_BOOTSTRAP_SECRET/,
  );

  // 7. Fully hardened production configuration succeeds
  const prod = validateEnv(VALID_PROD_ENV);
  assert.equal(prod.NODE_ENV, 'production');
  assert.equal(prod.REDIS_TLS, true);
});
