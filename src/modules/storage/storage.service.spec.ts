import 'reflect-metadata';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
} from '@aws-sdk/client-s3';
import { BadRequestException } from '@nestjs/common';
import assert from 'node:assert/strict';
import test from 'node:test';
import { Readable } from 'node:stream';
import { AssetEntity } from '../../database/entities/media-generation.entities';
import { MediaGenerationService } from '../media-generation/media-generation.service';
import {
  assertSafeObjectKey,
  assertSafeSvgBuffer,
  buildSafeContentDisposition,
  sanitizeSvgBuffer,
  StorageService,
  validateExtensionMatchesMime,
  verifyFileMagicBytes,
} from './storage.service';

test('validateExtensionMatchesMime accepts matching extensions and rejects spoofed ones', () => {
  assert.doesNotThrow(() => validateExtensionMatchesMime('hero-ad.png', 'image/png'));
  assert.doesNotThrow(() => validateExtensionMatchesMime('photo.JPEG', 'image/jpeg'));
  assert.doesNotThrow(() => validateExtensionMatchesMime('noext', 'image/webp'));

  assert.throws(
    () => validateExtensionMatchesMime('payload.html', 'image/png'),
    /does not match declared MIME type/i,
  );
  assert.throws(
    () => validateExtensionMatchesMime('script.js', 'video/mp4'),
    /does not match declared MIME type/i,
  );
});

test('verifyFileMagicBytes validates PNG, JPEG, WebP, MP4, TTF, AAC, PDF and rejects spoofed headers or unknown MIMEs', () => {
  const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
  assert.doesNotThrow(() => verifyFileMagicBytes(pngHeader, 'image/png'));

  const fakePng = Buffer.from('<html><script>alert(1)</script></html>', 'utf8');
  assert.throws(() => verifyFileMagicBytes(fakePng, 'image/png'), /does not match image\/png/i);

  const webpHeader = Buffer.from('RIFF\x00\x00\x00\x00WEBPdata', 'ascii');
  assert.doesNotThrow(() => verifyFileMagicBytes(webpHeader, 'image/webp'));

  const mp4Header = Buffer.from('\x00\x00\x00\x18ftypisom', 'ascii');
  assert.doesNotThrow(() => verifyFileMagicBytes(mp4Header, 'video/mp4'));
  assert.throws(() => verifyFileMagicBytes(fakePng, 'video/mp4'), /does not match video\/mp4/i);

  const ttfHeader = Buffer.from([0x00, 0x01, 0x00, 0x00, 0x00, 0x0f]);
  assert.doesNotThrow(() => verifyFileMagicBytes(ttfHeader, 'font/ttf'));
  assert.throws(() => verifyFileMagicBytes(fakePng, 'font/ttf'), /does not match font\/ttf/i);

  const aacAdts = Buffer.from([0xff, 0xf1, 0x50, 0x80]);
  assert.doesNotThrow(() => verifyFileMagicBytes(aacAdts, 'audio/aac'));
  assert.throws(() => verifyFileMagicBytes(fakePng, 'audio/aac'), /does not match audio\/aac/i);

  const binaryTxt = Buffer.from('hello\x00world', 'utf8');
  assert.throws(() => verifyFileMagicBytes(binaryTxt, 'text/plain'), /null bytes/i);

  assert.throws(
    () => verifyFileMagicBytes(Buffer.from('MZ...'), 'application/x-msdownload'),
    /Unsupported MIME type/i,
  );
});

test('Issue #8: assertSafeSvgBuffer and sanitizeSvgBuffer block SMIL, entity-encoded XSS, XXE, external refs, and CSS urls', () => {
  const cleanSvg = Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><!-- comment --><defs><clipPath id="clip0"><rect width="100" height="100"/></clipPath></defs><rect clip-path="url(#clip0)" width="100" height="100" fill="#141414"/></svg>',
  );
  const sanitized = sanitizeSvgBuffer(cleanSvg);
  assert.ok(!sanitized.toString('utf8').includes('<!-- comment -->'));

  const vectors = [
    '<svg><script>alert(1)</script></svg>',
    '<svg onload="fetch(\'https://evil.test\')"></svg>',
    '<svg><a href="javascript:alert(1)">click</a></svg>',
    '<svg><a href="&#x6a;avascript:alert(1)">obfuscated</a></svg>',
    '<svg><g &#111;nmouseover="alert(1)"></g></svg>',
    '<svg><set attributeName="href" to="javascript:alert(1)"/></svg>',
    '<svg><animate attributeName="onbegin" to="alert(1)"/></svg>',
    '<!DOCTYPE svg [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><svg>&xxe;</svg>',
    '<?xml-stylesheet type="text/xsl" href="https://evil.test/x.xsl"?><svg></svg>',
    '<svg><style>@import url("https://evil.test/x.css");</style></svg>',
    '<svg style="background:url(https://evil.test/leak)"></svg>',
    '<svg><use xlink:href="https://evil.test/sprite.svg#icon"/></svg>',
    '<html><svg></svg></html>',
  ];

  for (const vector of vectors) {
    assert.throws(
      () => assertSafeSvgBuffer(Buffer.from(vector, 'utf8')),
      BadRequestException,
      `Expected SVG XSS/XXE vector to be rejected: ${vector}`,
    );
  }
});

test('Issue #8: assertSafeObjectKey blocks path traversal and cross-tenant keys; buildSafeContentDisposition enforces attachment on SVG/docs', () => {
  assert.doesNotThrow(() => assertSafeObjectKey('orgs/org-1/image/abc.png', 'org-1'));
  assert.throws(() => assertSafeObjectKey('../secret.png', 'org-1'), /Invalid storage object key/);
  assert.throws(() => assertSafeObjectKey('/etc/passwd', 'org-1'), /Invalid storage object key/);
  assert.throws(
    () => assertSafeObjectKey('orgs/org-2/image/abc.png', 'org-1'),
    /does not belong to this organization/,
  );

  assert.match(buildSafeContentDisposition('image/svg+xml', 'logo.svg'), /^attachment;/);
  assert.match(buildSafeContentDisposition('application/pdf', 'doc.pdf'), /^attachment;/);
  assert.match(buildSafeContentDisposition('image/png', 'photo.png'), /^inline;/);
});

class InMemoryAssetRepo {
  private seq = 1;
  public readonly rows: Array<AssetEntity & { deletedAt?: Date | null }> = [];

  create(data: Partial<AssetEntity>) {
    return {
      id: `asset-${this.seq++}`,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
      ...data,
    } as AssetEntity;
  }

  async save(entity: AssetEntity) {
    const idx = this.rows.findIndex((r) => r.id === entity.id);
    if (idx >= 0) {
      this.rows[idx] = entity;
    } else {
      this.rows.push(entity);
    }
    return entity;
  }

  async findOne(opts: { where: { id: string; organizationId: string } }) {
    return (
      this.rows.find(
        (r) =>
          r.id === opts.where.id &&
          r.organizationId === opts.where.organizationId &&
          !r.deletedAt,
      ) ?? null
    );
  }

  async softRemove(entity: AssetEntity) {
    (entity as any).deletedAt = new Date();
    return entity;
  }
}

test('Issue #8: presign -> confirm upload flow verifies magic bytes, purges spoofed uploads, sanitizes SVGs, and serves safe downloads', async () => {
  const configService = {
    getOrThrow: (k: string) => {
      assert.equal(k, 'storage');
      return {
        provider: 'r2',
        region: 'auto',
        endpoint: 'https://r2.adcrex.test',
        bucket: 'adcrex-media',
        accessKeyId: 'test-access',
        secretAccessKey: 'test-secret',
        forcePathStyle: true,
        cdnBaseUrl: 'https://cdn.adcrex.test',
        presignExpiresSec: 900,
        maxUploadBytes: 5 * 1024 * 1024,
      };
    },
  };

  const storage = new StorageService(configService as any);
  const bucketObjects = new Map<
    string,
    { body: Buffer; contentType?: string; contentDisposition?: string }
  >();

  // Replace S3Client.send in memory for deterministic post-upload verification tests
  (storage as any).client = {
    send: async (cmd: unknown) => {
      if (cmd instanceof PutObjectCommand) {
        const key = cmd.input.Key!;
        const body = Buffer.isBuffer(cmd.input.Body)
          ? cmd.input.Body
          : Buffer.from(String(cmd.input.Body ?? ''), 'utf8');
        bucketObjects.set(key, {
          body,
          contentType: cmd.input.ContentType,
          contentDisposition: cmd.input.ContentDisposition,
        });
        return {};
      }
      if (cmd instanceof HeadObjectCommand) {
        const obj = bucketObjects.get(cmd.input.Key!);
        if (!obj) {
          throw new Error('NotFound');
        }
        return { ContentLength: obj.body.byteLength, ContentType: obj.contentType };
      }
      if (cmd instanceof GetObjectCommand) {
        const obj = bucketObjects.get(cmd.input.Key!);
        if (!obj) {
          throw new Error('NotFound');
        }
        return { Body: Readable.from([obj.body]) };
      }
      if (cmd instanceof DeleteObjectCommand) {
        bucketObjects.delete(cmd.input.Key!);
        return {};
      }
      throw new Error(`Unexpected S3 command: ${(cmd as any)?.constructor?.name}`);
    },
    middlewareStack: { clone: () => ({}) },
    config: (storage as any).client.config,
  };

  // Override getPresignedDownloadUrl/getPresignedUploadUrl URL signing cleanly while preserving disposition validation
  storage.getPresignedUploadUrl = async (params) => {
    const cleanName = params.filename.toLowerCase();
    validateExtensionMatchesMime(params.filename, params.mimeType);
    const key = `orgs/${params.organizationId}/${params.assetType}/test-${cleanName}`;
    return {
      bucket: 'adcrex-media',
      objectKey: key,
      uploadUrl: `https://r2.adcrex.test/presigned-put/${key}`,
      publicUrl: `https://cdn.adcrex.test/${key}`,
      expiresInSec: 900,
    };
  };
  storage.getPresignedDownloadUrl = async (objectKey, _exp, opts) => {
    const safeKey = assertSafeObjectKey(objectKey, opts?.organizationId);
    const disp = opts?.mimeType
      ? encodeURIComponent(buildSafeContentDisposition(opts.mimeType, opts.filename))
      : '';
    return `https://r2.adcrex.test/presigned-get/${safeKey}?response-content-disposition=${disp}`;
  };

  const assetRepo = new InMemoryAssetRepo();
  const mediaService = new MediaGenerationService(
    {} as any,
    {} as any,
    {} as any,
    {} as any,
    assetRepo as any,
    {} as any,
    {} as any,
    {} as any,
    {} as any,
    {} as any,
    storage,
  );

  // 1. Presigning registers asset as pending with publicUrl=null; unconfirmed asset cannot be served
  const fakePngBytes = Buffer.from('<html><script>alert(1)</script></html>', 'utf8');
  const spoofedPresign = await mediaService.presignAndRegisterAsset('org-1', 'user-1', {
    assetType: 'image',
    filename: 'hero.png',
    mimeType: 'image/png',
    byteSize: fakePngBytes.byteLength,
  });
  assert.equal(spoofedPresign.requiresConfirmation, true);
  assert.equal(spoofedPresign.asset.publicUrl, null);
  assert.equal((spoofedPresign.asset.metadataJson as any).uploadStatus, 'pending');

  await assert.rejects(
    () => mediaService.getAssetDownloadUrl('org-1', spoofedPresign.asset.id),
    /must be confirmed and verified/i,
  );

  // Attacker uploads spoofed HTML bytes into the PNG presigned key -> confirm MUST fail & purge S3 object + DB record
  bucketObjects.set(spoofedPresign.asset.objectKey, {
    body: fakePngBytes,
    contentType: 'image/png',
  });
  await assert.rejects(
    () => mediaService.confirmAssetUpload('org-1', spoofedPresign.asset.id, 'user-1'),
    /does not match image\/png/i,
  );
  assert.equal(bucketObjects.has(spoofedPresign.asset.objectKey), false);
  assert.equal(await assetRepo.findOne({ where: { id: spoofedPresign.asset.id, organizationId: 'org-1' } }), null);

  // 2. Valid SVG upload: confirm sanitizes comments, re-writes with ContentDisposition=attachment, and download serves as attachment
  const rawSvg = Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg"><!-- secret comment --><circle cx="10" cy="10" r="8"/></svg>',
    'utf8',
  );
  const svgPresign = await mediaService.presignAndRegisterAsset('org-1', 'user-1', {
    assetType: 'logo',
    filename: 'brand.svg',
    mimeType: 'image/svg+xml',
    byteSize: rawSvg.byteLength,
  });
  bucketObjects.set(svgPresign.asset.objectKey, {
    body: rawSvg,
    contentType: 'image/svg+xml',
  });

  const confirmed = await mediaService.confirmAssetUpload('org-1', svgPresign.asset.id, 'user-1');
  assert.equal(confirmed.verified, true);
  assert.ok(confirmed.asset.sha256);
  assert.equal((confirmed.asset.metadataJson as any).uploadStatus, 'verified');

  const storedObj = bucketObjects.get(svgPresign.asset.objectKey)!;
  assert.match(storedObj.contentDisposition ?? '', /^attachment;/);
  assert.ok(!storedObj.body.toString('utf8').includes('<!-- secret comment -->'));

  const download = await mediaService.getAssetDownloadUrl('org-1', svgPresign.asset.id);
  assert.match(download.disposition, /^attachment;/);
  assert.ok(download.downloadUrl.includes(encodeURIComponent('attachment;')));
});

