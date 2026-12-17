import test from 'node:test';
import assert from 'node:assert/strict';
import { BadRequestException } from '@nestjs/common';
import type { StorageConfig } from '../../config/configuration';
import {
  buildObjectKey,
  buildPublicUrl,
  sanitizeFilename,
  validateMimeAndSize,
} from './storage.service';

test('sanitizeFilename removes path traversal and unsafe characters', () => {
  assert.equal(sanitizeFilename('../../My Hero Shot (Final).PNG'), 'my-hero-shot-final-.png');
  assert.equal(sanitizeFilename('///'), 'asset');
});

test('validateMimeAndSize enforces MIME allowlist and size bounds', () => {
  assert.doesNotThrow(() => validateMimeAndSize('image', 'image/png', 1024, 10_000_000));
  assert.doesNotThrow(() => validateMimeAndSize('audio', 'audio/mpeg', 2048, 10_000_000));

  assert.throws(
    () => validateMimeAndSize('image', 'application/x-msdownload', 1024, 10_000_000),
    BadRequestException,
  );
  assert.throws(
    () => validateMimeAndSize('video', 'video/mp4', 20_000_000, 10_000_000),
    BadRequestException,
  );
  assert.throws(() => validateMimeAndSize('image', 'image/png', 0, 10_000_000), BadRequestException);
});

test('buildObjectKey namespaces assets by organization and appends missing extension', () => {
  const key = buildObjectKey({
    organizationId: 'org-123',
    assetType: 'audio',
    filename: 'creator voiceover',
    mimeType: 'audio/mpeg',
    uniqueId: 'uuid-1',
  });
  assert.equal(key, 'orgs/org-123/audio/uuid-1-creator-voiceover.mp3');
});

test('buildPublicUrl formats CDN, path-style R2/MinIO, and AWS S3 URLs properly', () => {
  const baseStorage: StorageConfig = {
    provider: 'r2',
    region: 'auto',
    endpoint: 'http://127.0.0.1:9000',
    bucket: 'adcrex-media',
    accessKeyId: 'k',
    secretAccessKey: 's',
    forcePathStyle: true,
    cdnBaseUrl: '',
    presignExpiresSec: 900,
    maxUploadBytes: 100 * 1024 * 1024,
  };

  assert.equal(
    buildPublicUrl(baseStorage, '/orgs/1/image/a.png'),
    'http://127.0.0.1:9000/adcrex-media/orgs/1/image/a.png',
  );
  assert.equal(
    buildPublicUrl({ ...baseStorage, cdnBaseUrl: 'https://cdn.adcrex.com/' }, 'orgs/1/image/a.png'),
    'https://cdn.adcrex.com/orgs/1/image/a.png',
  );
  assert.equal(
    buildPublicUrl(
      { ...baseStorage, provider: 's3', region: 'us-east-1', endpoint: '' },
      'orgs/1/image/a.png',
    ),
    'https://adcrex-media.s3.us-east-1.amazonaws.com/orgs/1/image/a.png',
  );
});
