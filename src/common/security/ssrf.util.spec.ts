import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import dns from 'node:dns/promises';
import { BadRequestException } from '@nestjs/common';
import {
  assertSameProviderDomainUrl,
  isPrivateOrReservedIp,
  isRestrictedHostname,
  safeFetch,
  validateExternalUrl,
  validateExternalUrlSyntax,
} from './ssrf.util';

test('isPrivateOrReservedIp identifies IPv4, IPv6 brackets, IPv4-mapped hex, and reserved ranges', () => {
  assert.equal(isPrivateOrReservedIp('127.0.0.1'), true);
  assert.equal(isPrivateOrReservedIp('0.0.0.0'), true);
  assert.equal(isPrivateOrReservedIp('10.0.0.5'), true);
  assert.equal(isPrivateOrReservedIp('100.64.0.1'), true);
  assert.equal(isPrivateOrReservedIp('172.16.10.2'), true);
  assert.equal(isPrivateOrReservedIp('192.168.1.100'), true);
  assert.equal(isPrivateOrReservedIp('169.254.169.254'), true);
  assert.equal(isPrivateOrReservedIp('198.18.0.1'), true);
  assert.equal(isPrivateOrReservedIp('224.0.0.1'), true);

  assert.equal(isPrivateOrReservedIp('::'), true);
  assert.equal(isPrivateOrReservedIp('::1'), true);
  assert.equal(isPrivateOrReservedIp('[::1]'), true);
  assert.equal(isPrivateOrReservedIp('0000:0000:0000:0000:0000:0000:0000:0001'), true);
  assert.equal(isPrivateOrReservedIp('::ffff:127.0.0.1'), true);
  assert.equal(isPrivateOrReservedIp('[::ffff:7f00:1]'), true);
  assert.equal(isPrivateOrReservedIp('[::ffff:a9fe:a9fe]'), true);
  assert.equal(isPrivateOrReservedIp('fe80::1%eth0'), true);
  assert.equal(isPrivateOrReservedIp('fc00::1'), true);
  assert.equal(isPrivateOrReservedIp('fd12:3456:789a::1'), true);
  assert.equal(isPrivateOrReservedIp('64:ff9b::127.0.0.1'), true);
  assert.equal(isPrivateOrReservedIp('100::1'), true);
  assert.equal(isPrivateOrReservedIp('2001:db8::1'), true);
  assert.equal(isPrivateOrReservedIp('ff02::1'), true);

  assert.equal(isPrivateOrReservedIp('8.8.8.8'), false);
  assert.equal(isPrivateOrReservedIp('1.1.1.1'), false);
  assert.equal(isPrivateOrReservedIp('[2606:4700:4700::1111]'), false);
});

test('isRestrictedHostname blocks single-label services and internal domains', () => {
  assert.equal(isRestrictedHostname('redis'), true);
  assert.equal(isRestrictedHostname('mysql'), true);
  assert.equal(isRestrictedHostname('metadata'), true);
  assert.equal(isRestrictedHostname('localhost'), true);
  assert.equal(isRestrictedHostname('sub.localhost'), true);
  assert.equal(isRestrictedHostname('host.docker.internal'), true);
  assert.equal(isRestrictedHostname('metadata.google.internal'), true);
  assert.equal(isRestrictedHostname('printer.local'), true);
  assert.equal(isRestrictedHostname('router.home.arpa'), true);
  assert.equal(isRestrictedHostname('app.localdomain'), true);

  assert.equal(isRestrictedHostname('api.adcrex.io'), false);
});

test('validateExternalUrl enforces HTTPS by default, blocks IPv6/internal hosts/ports, and resolves DNS', async () => {
  const dnsStub = mock.method(dns, 'lookup', async (hostname: string) => {
    if (hostname === 'rebind.evil.test') {
      return [{ address: '127.0.0.1', family: 4 }];
    }
    if (hostname === 'rebind-v6.evil.test') {
      return [{ address: '::ffff:a9fe:a9fe', family: 6 }];
    }
    return [{ address: '93.184.216.34', family: 4 }];
  });

  try {
    await assert.rejects(() => validateExternalUrl('http://127.0.0.1:3306'), BadRequestException);
    await assert.rejects(
      () => validateExternalUrl('https://[::1]/admin'),
      BadRequestException,
    );
    await assert.rejects(
      () => validateExternalUrl('https://[::ffff:127.0.0.1]/latest'),
      BadRequestException,
    );
    await assert.rejects(
      () => validateExternalUrl('https://[::ffff:169.254.169.254]/latest/meta-data/'),
      BadRequestException,
    );
    await assert.rejects(
      () => validateExternalUrl('http://169.254.169.254/latest/meta-data'),
      BadRequestException,
    );
    await assert.rejects(() => validateExternalUrl('https://localhost:3000'), BadRequestException);
    await assert.rejects(() => validateExternalUrl('https://redis/metrics'), BadRequestException);
    await assert.rejects(() => validateExternalUrl('https://db.internal/api'), BadRequestException);
    await assert.rejects(() => validateExternalUrl('file:///etc/passwd'), BadRequestException);
    await assert.rejects(
      () => validateExternalUrl('https://user:pass@example.com'),
      BadRequestException,
    );
    // Default httpsOnly enforcement rejects plain HTTP even without options
    await assert.rejects(() => validateExternalUrl('http://velonord.com'), BadRequestException);
    // Non-443 port blocked on HTTPS URLs
    await assert.rejects(
      () => validateExternalUrl('https://velonord.com:8443/api'),
      BadRequestException,
    );
    // DNS rebinding / private DNS resolution rejected
    await assert.rejects(
      () => validateExternalUrl('https://rebind.evil.test/hook'),
      BadRequestException,
    );
    await assert.rejects(
      () => validateExternalUrl('https://rebind-v6.evil.test/hook'),
      BadRequestException,
    );
    // Domain allowlist enforced
    await assert.rejects(
      () =>
        validateExternalUrl('https://evil.example.com', {
          allowedHostSuffixes: ['myshopify.com'],
        }),
      BadRequestException,
    );

    const valid = await validateExternalUrl('https://velonord.myshopify.com/admin', {
      allowedHostSuffixes: ['myshopify.com'],
    });
    assert.equal(valid.hostname, 'velonord.myshopify.com');
  } finally {
    dnsStub.mock.restore();
  }
});

test('validateExternalUrlSyntax and assertSameProviderDomainUrl reject untrusted hosts', async () => {
  assert.throws(
    () => validateExternalUrlSyntax('https://[::ffff:7f00:1]/x', { httpsOnly: true }),
    BadRequestException,
  );
  assert.throws(
    () => validateExternalUrlSyntax('https://minio:9000/bucket', { httpsOnly: true }),
    BadRequestException,
  );

  const dnsStub = mock.method(dns, 'lookup', async () => [
    { address: '93.184.216.34', family: 4 },
  ]);
  try {
    await assert.rejects(
      () =>
        assertSameProviderDomainUrl(
          'https://attacker-collector.example/steal',
          'https://api.bfl.ml/v1',
        ),
      BadRequestException,
    );
    const sameDomain = await assertSameProviderDomainUrl(
      'https://us1.bfl.ml/v1/get_result?id=123',
      'https://api.bfl.ml/v1',
    );
    assert.equal(sameDomain.hostname, 'us1.bfl.ml');
  } finally {
    dnsStub.mock.restore();
  }
});

test('safeFetch rejects redirects to internal targets and strips sensitive headers across origins', async () => {
  const origFetch = globalThis.fetch;
  const dnsStub = mock.method(dns, 'lookup', async () => [
    { address: '93.184.216.34', family: 4 },
  ]);

  globalThis.fetch = (async () =>
    new Response(null, {
      status: 302,
      headers: { Location: 'http://169.254.169.254/latest/meta-data' },
    })) as typeof fetch;

  try {
    // Reject HTTP/internal redirect hop cleanly before hitting 169.254.169.254
    await assert.rejects(
      () =>
        safeFetch('https://safe-source.example/to-evil', {
          httpsOnly: true,
        }),
      BadRequestException,
    );
  } finally {
    globalThis.fetch = origFetch;
    dnsStub.mock.restore();
  }

  // Test redirect handling with mocked global fetch without real TLS cert
  const seenHeaders: Array<Record<string, string>> = [];
  globalThis.fetch = (async (url: unknown, init?: RequestInit) => {
    const hdrs: Record<string, string> = {};
    new Headers(init?.headers).forEach((v, k) => {
      hdrs[k] = v;
    });
    seenHeaders.push(hdrs);

    if (seenHeaders.length === 1 || String(url).includes('/submit')) {
      return new Response(null, {
        status: 302,
        headers: { Location: 'https://cdn-other.example.net/asset.png' },
      });
    }
    return new Response('ok', { status: 200 });
  }) as typeof fetch;

  const dnsStub2 = mock.method(dns, 'lookup', async () => [
    { address: '93.184.216.34', family: 4 },
  ]);
  try {
    const res = await safeFetch('https://origin-one.example.org/start', {
      headers: {
        Authorization: 'Bearer super-secret',
        Cookie: 'session=secret',
        'X-Shopify-Access-Token': 'shpat_secret',
        Accept: 'application/json',
      },
    });
    assert.equal(res.status, 200);
    assert.equal(seenHeaders.length, 2);
    assert.equal(seenHeaders[0].authorization, 'Bearer super-secret');
    assert.equal(seenHeaders[1].authorization, undefined);
    assert.equal(seenHeaders[1].cookie, undefined);
    assert.equal(seenHeaders[1]['x-shopify-access-token'], undefined);
    assert.equal(seenHeaders[1].accept, 'application/json');

    // Non-idempotent POST must not follow redirects
    await assert.rejects(
      () =>
        safeFetch('https://origin-one.example.org/submit', {
          method: 'POST',
        }),
      BadRequestException,
    );
  } finally {
    dnsStub2.mock.restore();
    globalThis.fetch = origFetch;
  }
});
