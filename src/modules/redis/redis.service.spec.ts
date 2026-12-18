import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRedisOptions, RELEASE_LOCK_LUA } from './redis.service';

test('buildRedisOptions configures lazyConnect, BullMQ-safe maxRetriesPerRequest, and optional TLS', () => {
  const devOpts = buildRedisOptions({
    host: '127.0.0.1',
    port: 6379,
    password: '',
    db: 0,
    keyPrefix: 'adcrex:dev:',
    tls: false,
  });

  assert.equal(devOpts.host, '127.0.0.1');
  assert.equal(devOpts.port, 6379);
  assert.equal(devOpts.password, undefined);
  assert.equal(devOpts.lazyConnect, true);
  assert.equal(devOpts.maxRetriesPerRequest, null);
  assert.equal(devOpts.tls, undefined);

  const prodOpts = buildRedisOptions({
    host: 'redis.internal',
    port: 6380,
    password: 'secret',
    db: 2,
    keyPrefix: 'adcrex:prod:',
    tls: true,
  });

  assert.equal(prodOpts.password, 'secret');
  assert.deepEqual(prodOpts.tls, { minVersion: 'TLSv1.2', rejectUnauthorized: true });
});

test('RELEASE_LOCK_LUA performs atomic token check before delete', () => {
  assert.match(RELEASE_LOCK_LUA, /redis\.call\("get",\s*KEYS\[1\]\)\s*==\s*ARGV\[1\]/);
  assert.match(RELEASE_LOCK_LUA, /redis\.call\("del",\s*KEYS\[1\]\)/);
});
