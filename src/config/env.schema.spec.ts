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

test('validateEnv rejects default dev JWT secrets and empty MYSQL_PASSWORD in production', () => {
  assert.throws(
    () =>
      validateEnv({
        NODE_ENV: 'production',
        MYSQL_PASSWORD: '',
      }),
    /Production requires/,
  );

  const prod = validateEnv({
    NODE_ENV: 'production',
    JWT_ACCESS_SECRET: 'prod-access-secret-9876543210-abcdef',
    JWT_REFRESH_SECRET: 'prod-refresh-secret-9876543210-abcdef',
    MYSQL_PASSWORD: 'strong-mysql-password',
  });
  assert.equal(prod.NODE_ENV, 'production');
});
