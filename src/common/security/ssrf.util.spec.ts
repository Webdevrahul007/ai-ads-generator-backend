import test from 'node:test';
import assert from 'node:assert/strict';
import { BadRequestException } from '@nestjs/common';
import { isPrivateOrReservedIp, validateExternalUrl } from './ssrf.util';

test('isPrivateOrReservedIp identifies loopback, private, link-local, and metadata IPs', () => {
  assert.equal(isPrivateOrReservedIp('127.0.0.1'), true);
  assert.equal(isPrivateOrReservedIp('10.0.0.5'), true);
  assert.equal(isPrivateOrReservedIp('172.16.10.2'), true);
  assert.equal(isPrivateOrReservedIp('192.168.1.100'), true);
  assert.equal(isPrivateOrReservedIp('169.254.169.254'), true);
  assert.equal(isPrivateOrReservedIp('::1'), true);
  assert.equal(isPrivateOrReservedIp('::ffff:127.0.0.1'), true);
  assert.equal(isPrivateOrReservedIp('fe80::1'), true);

  assert.equal(isPrivateOrReservedIp('8.8.8.8'), false);
  assert.equal(isPrivateOrReservedIp('1.1.1.1'), false);
});

test('validateExternalUrl blocks SSRF vectors and enforces HTTPS + domain allowlists', async () => {
  await assert.rejects(() => validateExternalUrl('http://127.0.0.1:3306'), BadRequestException);
  await assert.rejects(() => validateExternalUrl('http://169.254.169.254/latest/meta-data'), BadRequestException);
  await assert.rejects(() => validateExternalUrl('https://localhost:3000'), BadRequestException);
  await assert.rejects(() => validateExternalUrl('https://db.internal/api'), BadRequestException);
  await assert.rejects(() => validateExternalUrl('file:///etc/passwd'), BadRequestException);
  await assert.rejects(() => validateExternalUrl('https://user:pass@example.com'), BadRequestException);
  await assert.rejects(
    () => validateExternalUrl('http://velonord.com', { httpsOnly: true, skipDnsLookup: true }),
    BadRequestException,
  );
  await assert.rejects(
    () =>
      validateExternalUrl('https://evil.example.com', {
        httpsOnly: true,
        allowedHostSuffixes: ['myshopify.com'],
        skipDnsLookup: true,
      }),
    BadRequestException,
  );

  const valid = await validateExternalUrl('https://velonord.myshopify.com/admin', {
    httpsOnly: true,
    allowedHostSuffixes: ['myshopify.com'],
    skipDnsLookup: true,
  });
  assert.equal(valid.hostname, 'velonord.myshopify.com');
});
