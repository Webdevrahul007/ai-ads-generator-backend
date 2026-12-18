import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'node:crypto';
import { extname } from 'node:path';
import { v4 as uuidv4 } from 'uuid';
import type { StorageConfig } from '../../config/configuration';
import type { AssetType } from '../../database/entities/media-generation.entities';

export const ALLOWED_UPLOAD_MIMES: Record<AssetType, readonly string[]> = {
  image: ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml', 'image/gif'],
  video: ['video/mp4', 'video/webm', 'video/quicktime'],
  audio: ['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/x-wav', 'audio/mp4', 'audio/aac', 'audio/ogg'],
  logo: ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'],
  font: ['font/woff2', 'font/woff', 'font/ttf', 'application/font-woff2'],
  document: ['application/pdf', 'text/plain', 'application/json'],
};

const MIME_TO_EXT: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
  'image/svg+xml': '.svg',
  'image/gif': '.gif',
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/quicktime': '.mov',
  'audio/mpeg': '.mp3',
  'audio/mp3': '.mp3',
  'audio/wav': '.wav',
  'audio/x-wav': '.wav',
  'audio/mp4': '.m4a',
  'audio/aac': '.aac',
  'audio/ogg': '.ogg',
  'application/pdf': '.pdf',
  'text/plain': '.txt',
  'application/json': '.json',
};

const ALLOWED_EXTS_FOR_MIME: Record<string, readonly string[]> = {
  'image/png': ['.png'],
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/webp': ['.webp'],
  'image/svg+xml': ['.svg'],
  'image/gif': ['.gif'],
  'video/mp4': ['.mp4'],
  'video/webm': ['.webm'],
  'video/quicktime': ['.mov'],
  'audio/mpeg': ['.mp3'],
  'audio/mp3': ['.mp3'],
  'audio/wav': ['.wav'],
  'audio/x-wav': ['.wav'],
  'audio/mp4': ['.m4a', '.mp4'],
  'audio/aac': ['.aac'],
  'audio/ogg': ['.ogg'],
  'font/woff2': ['.woff2'],
  'font/woff': ['.woff'],
  'font/ttf': ['.ttf'],
  'application/font-woff2': ['.woff2'],
  'application/pdf': ['.pdf'],
  'text/plain': ['.txt'],
  'application/json': ['.json'],
};

export function sanitizeFilename(rawName: string): string {
  const base = rawName
    .split(/[\\/]/)
    .pop()
    ?.trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return base && base.length > 0 ? base.slice(0, 120) : 'asset';
}

export function validateExtensionMatchesMime(filename: string, mimeType: string): void {
  const cleanName = sanitizeFilename(filename);
  const ext = extname(cleanName).toLowerCase();
  if (!ext) {
    return;
  }
  const normalizedMime = mimeType.trim().toLowerCase();
  const allowedExts = ALLOWED_EXTS_FOR_MIME[normalizedMime];
  if (!allowedExts || !allowedExts.includes(ext)) {
    throw new BadRequestException(
      `File extension "${ext}" does not match declared MIME type "${mimeType}".`,
    );
  }
}

const MAX_SVG_BYTES = 2 * 1024 * 1024;

export const INLINE_SAFE_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/mp4',
  'audio/aac',
  'audio/ogg',
]);

export function decodeHtmlEntitiesForSecurityCheck(input: string): string {
  return input
    .replace(/&#x([0-9a-f]+);?/gi, (_, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : '';
    })
    .replace(/&#([0-9]+);?/g, (_, dec: string) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : '';
    })
    .replace(/&colon;/gi, ':')
    .replace(/&tab;/gi, '\t')
    .replace(/&newline;/gi, '\n')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&apos;/gi, "'")
    .replace(/&amp;/gi, '&');
}

export function sanitizeSvgBuffer(buffer: Buffer): Buffer {
  if (buffer.byteLength === 0) {
    throw new BadRequestException('Uploaded SVG file cannot be empty.');
  }
  if (buffer.byteLength > MAX_SVG_BYTES) {
    throw new BadRequestException('Uploaded SVG exceeds maximum allowed size (2 MiB).');
  }
  if (buffer.includes(0x00)) {
    throw new BadRequestException('Uploaded SVG contains invalid null bytes.');
  }

  let text = buffer.toString('utf8');
  // Strip UTF-8 BOM and comments cleanly before validating root & content
  text = text.replace(/^\uFEFF/, '').replace(/<!--[\s\S]*?-->/g, '').trim();

  assertSafeSvgBuffer(Buffer.from(text, 'utf8'));
  return Buffer.from(text, 'utf8');
}

export function assertSafeSvgBuffer(buffer: Buffer): void {
  if (buffer.byteLength === 0 || buffer.byteLength > MAX_SVG_BYTES) {
    throw new BadRequestException('Invalid SVG size.');
  }
  if (buffer.includes(0x00)) {
    throw new BadRequestException('Invalid SVG document: contains null bytes.');
  }

  const rawText = buffer.toString('utf8').replace(/^\uFEFF/, '').trim();
  // Require document to begin with optional <?xml ...?> declaration followed immediately by <svg root
  const withoutXmlDecl = rawText.replace(/^<\?xml\s+version\s*=\s*['"][^'"]+['"][^?]*\?>\s*/i, '');
  if (!/^<svg\b/i.test(withoutXmlDecl) || !/<\/svg>\s*$/i.test(withoutXmlDecl)) {
    throw new BadRequestException('Invalid SVG document: root element must be <svg>.');
  }

  // Reject any remaining processing instructions (e.g. <?xml-stylesheet ...?>) or DTD/ENTITY
  if (/<\?/i.test(withoutXmlDecl) || /<!(doctype|entity|element|attlist)\b/i.test(rawText)) {
    throw new BadRequestException('Uploaded SVG contains prohibited XML DTD or processing instructions.');
  }

  // Inspect raw text, entity-decoded text, and whitespace/control-stripped text
  const decodedText = decodeHtmlEntitiesForSecurityCheck(rawText);
  const compactDecoded = decodedText.replace(/[\u0000-\u0020]+/g, '');

  const unsafeTagOrAttrPatterns: RegExp[] = [
    /<script\b/i,
    /<\/script/i,
    /<foreignobject\b/i,
    /<iframe\b/i,
    /<object\b/i,
    /<embed\b/i,
    /<applet\b/i,
    /<frame\b/i,
    /<frameset\b/i,
    /<meta\b/i,
    /<base\b/i,
    /<link\b/i,
    /<form\b/i,
    /<input\b/i,
    /<button\b/i,
    /<textarea\b/i,
    /<select\b/i,
    /<audio\b/i,
    /<video\b/i,
    /<source\b/i,
    /<track\b/i,
    /<canvas\b/i,
    /<handler\b/i,
    /<listener\b/i,
    /<animate\b/i,
    /<animatemotion\b/i,
    /<animatetransform\b/i,
    /<animatecolor\b/i,
    /<set\b/i,
    /<mpath\b/i,
    /<style\b/i,
    /<title\b[\s\S]*<(script|iframe|img|svg)/i,
    /[\s/<]on[a-z]+\s*=/i,
    /attributename\s*=\s*['"]?\s*(on[a-z]+|href|xlink:href)/i,
  ];

  const unsafeUriOrCssPatterns: RegExp[] = [
    /javascript:/i,
    /vbscript:/i,
    /data:/i,
    /file:/i,
    /blob:/i,
    /@import/i,
    /expression\s*\(/i,
    /-moz-binding/i,
    /behavior\s*:/i,
    /\burl\s*\(\s*['"]?\s*(?!#)/i,
  ];

  for (const text of [rawText, decodedText]) {
    for (const pattern of unsafeTagOrAttrPatterns) {
      if (pattern.test(text)) {
        throw new BadRequestException('Uploaded SVG contains unsafe active or scripted content.');
      }
    }
  }

  for (const text of [rawText, decodedText, compactDecoded]) {
    for (const pattern of unsafeUriOrCssPatterns) {
      if (pattern.test(text)) {
        throw new BadRequestException('Uploaded SVG contains unsafe script URI or external CSS reference.');
      }
    }
  }

  // Block external href / xlink:href / src / action references (only internal #id fragment allowed)
  const attrRefRegex = /\b(?:xlink:href|href|src|action|formaction|poster)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi;
  let match: RegExpExecArray | null;
  while ((match = attrRefRegex.exec(decodedText)) !== null) {
    const val = (match[1] ?? match[2] ?? match[3] ?? '').trim();
    if (val && !val.startsWith('#')) {
      throw new BadRequestException('Uploaded SVG external resource references are not permitted.');
    }
  }
}

export function verifyFileMagicBytes(buffer: Buffer, mimeType: string): void {
  const mime = mimeType.trim().toLowerCase();
  if (buffer.byteLength === 0) {
    throw new BadRequestException('Uploaded file cannot be empty.');
  }

  const startsWithAscii = (offset: number, expected: string): boolean =>
    buffer.byteLength >= offset + expected.length &&
    buffer.subarray(offset, offset + expected.length).toString('ascii') === expected;

  const startsWithHex = (bytes: number[]): boolean =>
    buffer.byteLength >= bytes.length && bytes.every((val, idx) => buffer[idx] === val);

  switch (mime) {
    case 'image/png':
      if (!startsWithHex([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
        throw new BadRequestException('Binary signature does not match image/png.');
      }
      return;
    case 'image/jpeg':
      if (!startsWithHex([0xff, 0xd8, 0xff])) {
        throw new BadRequestException('Binary signature does not match image/jpeg.');
      }
      return;
    case 'image/gif':
      if (!startsWithAscii(0, 'GIF87a') && !startsWithAscii(0, 'GIF89a')) {
        throw new BadRequestException('Binary signature does not match image/gif.');
      }
      return;
    case 'image/webp':
      if (!startsWithAscii(0, 'RIFF') || !startsWithAscii(8, 'WEBP')) {
        throw new BadRequestException('Binary signature does not match image/webp.');
      }
      return;
    case 'image/svg+xml':
      assertSafeSvgBuffer(buffer);
      return;
    case 'video/mp4':
    case 'audio/mp4':
      if (!startsWithAscii(4, 'ftyp')) {
        throw new BadRequestException(`Binary signature does not match ${mime}.`);
      }
      return;
    case 'video/quicktime':
      if (
        !startsWithAscii(4, 'ftyp') &&
        !startsWithAscii(4, 'moov') &&
        !startsWithAscii(4, 'wide') &&
        !startsWithAscii(4, 'mdat')
      ) {
        throw new BadRequestException('Binary signature does not match video/quicktime.');
      }
      return;
    case 'video/webm':
      if (!startsWithHex([0x1a, 0x45, 0xdf, 0xa3])) {
        throw new BadRequestException('Binary signature does not match video/webm.');
      }
      return;
    case 'audio/wav':
    case 'audio/x-wav':
      if (!startsWithAscii(0, 'RIFF') || !startsWithAscii(8, 'WAVE')) {
        throw new BadRequestException(`Binary signature does not match ${mime}.`);
      }
      return;
    case 'audio/mpeg':
    case 'audio/mp3': {
      const hasId3 = startsWithAscii(0, 'ID3');
      const hasMpegSync =
        buffer.byteLength >= 2 && buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0;
      if (!hasId3 && !hasMpegSync) {
        throw new BadRequestException(`Binary signature does not match ${mime}.`);
      }
      return;
    }
    case 'audio/ogg':
      if (!startsWithAscii(0, 'OggS')) {
        throw new BadRequestException('Binary signature does not match audio/ogg.');
      }
      return;
    case 'audio/aac': {
      const hasAdts =
        buffer.byteLength >= 2 && buffer[0] === 0xff && (buffer[1] & 0xf0) === 0xf0;
      const hasAdif = startsWithAscii(0, 'ADIF');
      const hasId3 = startsWithAscii(0, 'ID3');
      if (!hasAdts && !hasAdif && !hasId3) {
        throw new BadRequestException('Binary signature does not match audio/aac.');
      }
      return;
    }
    case 'application/pdf':
      if (!startsWithAscii(0, '%PDF-')) {
        throw new BadRequestException('Binary signature does not match application/pdf.');
      }
      return;
    case 'font/woff2':
    case 'application/font-woff2':
      if (!startsWithAscii(0, 'wOF2')) {
        throw new BadRequestException(`Binary signature does not match ${mime}.`);
      }
      return;
    case 'font/woff':
      if (!startsWithAscii(0, 'wOFF')) {
        throw new BadRequestException('Binary signature does not match font/woff.');
      }
      return;
    case 'font/ttf': {
      const isTrueType = startsWithHex([0x00, 0x01, 0x00, 0x00]);
      const isOtto = startsWithAscii(0, 'OTTO');
      const isTrue = startsWithAscii(0, 'true') || startsWithAscii(0, 'typ1');
      if (!isTrueType && !isOtto && !isTrue) {
        throw new BadRequestException('Binary signature does not match font/ttf.');
      }
      return;
    }
    case 'text/plain': {
      if (buffer.includes(0x00)) {
        throw new BadRequestException('Binary null bytes are not allowed in text/plain.');
      }
      const decoded = buffer.toString('utf8');
      if (/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(decoded)) {
        throw new BadRequestException('Binary control characters are not allowed in text/plain.');
      }
      return;
    }
    case 'application/json':
      if (buffer.includes(0x00)) {
        throw new BadRequestException('Binary null bytes are not allowed in application/json.');
      }
      try {
        JSON.parse(buffer.toString('utf8'));
      } catch {
        throw new BadRequestException('Invalid JSON payload.');
      }
      return;
    default:
      throw new BadRequestException(`Unsupported MIME type "${mimeType}" for magic-byte verification.`);
  }
}

export function validateMimeAndSize(
  assetType: AssetType,
  mimeType: string,
  byteSize: number,
  maxUploadBytes: number,
): void {
  const normalizedMime = mimeType.trim().toLowerCase();
  const allowed = ALLOWED_UPLOAD_MIMES[assetType];
  if (!allowed || !allowed.includes(normalizedMime)) {
    throw new BadRequestException(
      `Unsupported MIME type "${mimeType}" for asset type "${assetType}".`,
    );
  }
  if (!Number.isFinite(byteSize) || byteSize <= 0) {
    throw new BadRequestException('File size must be greater than zero bytes.');
  }
  if (byteSize > maxUploadBytes) {
    throw new BadRequestException(
      `File size (${byteSize} bytes) exceeds maximum allowed limit (${maxUploadBytes} bytes).`,
    );
  }
}

export function assertSafeObjectKey(objectKey: string, organizationId?: string): string {
  const key = objectKey.trim();
  if (
    !key ||
    key.startsWith('/') ||
    key.includes('\\') ||
    key.includes('..') ||
    /[\x00-\x1f\x7f]/.test(key)
  ) {
    throw new BadRequestException('Invalid storage object key.');
  }
  if (organizationId) {
    const cleanOrg = organizationId.replace(/[^a-zA-Z0-9-]/g, '');
    if (!key.startsWith(`orgs/${cleanOrg}/`)) {
      throw new BadRequestException('Storage object key does not belong to this organization.');
    }
  }
  return key;
}

export function buildSafeContentDisposition(mimeType: string, filename = 'asset'): string {
  const normalizedMime = mimeType.trim().toLowerCase();
  const safeName = sanitizeFilename(filename).replace(/"/g, '');
  const dispositionType = INLINE_SAFE_MIMES.has(normalizedMime) ? 'inline' : 'attachment';
  return `${dispositionType}; filename="${safeName}"`;
}

export function buildObjectKey(params: {
  organizationId: string;
  assetType: AssetType;
  filename: string;
  mimeType: string;
  uniqueId?: string;
}): string {
  const cleanOrg = params.organizationId.replace(/[^a-zA-Z0-9-]/g, '');
  const cleanName = sanitizeFilename(params.filename);
  const existingExt = extname(cleanName);
  const expectedExt = MIME_TO_EXT[params.mimeType.trim().toLowerCase()] ?? '';
  const finalName = existingExt ? cleanName : `${cleanName}${expectedExt}`;
  const id = params.uniqueId ?? uuidv4();
  return `orgs/${cleanOrg}/${params.assetType}/${id}-${finalName}`;
}

export function buildPublicUrl(storage: StorageConfig, objectKey: string): string {
  const cleanKey = objectKey.replace(/^\/+/, '');
  if (storage.cdnBaseUrl) {
    return `${storage.cdnBaseUrl.replace(/\/+$/, '')}/${cleanKey}`;
  }
  if (storage.endpoint) {
    const base = storage.endpoint.replace(/\/+$/, '');
    return storage.forcePathStyle ? `${base}/${storage.bucket}/${cleanKey}` : `${base}/${cleanKey}`;
  }
  return `https://${storage.bucket}.s3.${storage.region}.amazonaws.com/${cleanKey}`;
}

export interface UploadBufferResult {
  bucket: string;
  objectKey: string;
  publicUrl: string;
  sha256: string;
  byteSize: number;
  mimeType: string;
}

export interface PresignedUploadResult {
  bucket: string;
  objectKey: string;
  uploadUrl: string;
  publicUrl: string;
  expiresInSec: number;
}

@Injectable()
export class StorageService {
  private readonly config: StorageConfig;
  private readonly client: S3Client;

  constructor(configService: ConfigService) {
    this.config = configService.getOrThrow<StorageConfig>('storage');
    this.client = new S3Client({
      region: this.config.region,
      endpoint: this.config.endpoint || undefined,
      forcePathStyle: this.config.forcePathStyle,
      credentials: {
        accessKeyId: this.config.accessKeyId,
        secretAccessKey: this.config.secretAccessKey,
      },
    });
  }

  getStorageSummary(): {
    provider: 's3' | 'r2';
    bucket: string;
    region: string;
    endpointConfigured: boolean;
    cdnConfigured: boolean;
  } {
    return {
      provider: this.config.provider,
      bucket: this.config.bucket,
      region: this.config.region,
      endpointConfigured: Boolean(this.config.endpoint),
      cdnConfigured: Boolean(this.config.cdnBaseUrl),
    };
  }

  async uploadBuffer(params: {
    organizationId: string;
    assetType: AssetType;
    filename: string;
    mimeType: string;
    buffer: Buffer;
    cacheControl?: string;
  }): Promise<UploadBufferResult> {
    const normalizedMime = params.mimeType.trim().toLowerCase();
    validateMimeAndSize(
      params.assetType,
      normalizedMime,
      params.buffer.byteLength,
      this.config.maxUploadBytes,
    );
    validateExtensionMatchesMime(params.filename, normalizedMime);

    let finalBuffer = params.buffer;
    if (normalizedMime === 'image/svg+xml') {
      finalBuffer = sanitizeSvgBuffer(params.buffer);
    } else {
      verifyFileMagicBytes(params.buffer, normalizedMime);
    }

    const objectKey = buildObjectKey({
      organizationId: params.organizationId,
      assetType: params.assetType,
      filename: params.filename,
      mimeType: normalizedMime,
    });

    const sha256 = createHash('sha256').update(finalBuffer).digest('hex');

    await this.client.send(
      new PutObjectCommand({
        Bucket: this.config.bucket,
        Key: objectKey,
        Body: finalBuffer,
        ContentType: normalizedMime,
        ContentLength: finalBuffer.byteLength,
        ContentDisposition: buildSafeContentDisposition(normalizedMime, params.filename),
        CacheControl: params.cacheControl ?? 'public, max-age=31536000, immutable',
        Metadata: {
          sha256,
          organizationId: params.organizationId,
        },
      }),
    );

    return {
      bucket: this.config.bucket,
      objectKey,
      publicUrl: buildPublicUrl(this.config, objectKey),
      sha256,
      byteSize: finalBuffer.byteLength,
      mimeType: normalizedMime,
    };
  }

  async getPresignedUploadUrl(params: {
    organizationId: string;
    assetType: AssetType;
    filename: string;
    mimeType: string;
    byteSize: number;
  }): Promise<PresignedUploadResult> {
    const normalizedMime = params.mimeType.trim().toLowerCase();
    validateMimeAndSize(
      params.assetType,
      normalizedMime,
      params.byteSize,
      this.config.maxUploadBytes,
    );
    validateExtensionMatchesMime(params.filename, normalizedMime);

    const objectKey = buildObjectKey({
      organizationId: params.organizationId,
      assetType: params.assetType,
      filename: params.filename,
      mimeType: normalizedMime,
    });

    const command = new PutObjectCommand({
      Bucket: this.config.bucket,
      Key: objectKey,
      ContentType: normalizedMime,
      ContentLength: params.byteSize,
    });

    const uploadUrl = await getSignedUrl(this.client, command, {
      expiresIn: this.config.presignExpiresSec,
    });

    return {
      bucket: this.config.bucket,
      objectKey,
      uploadUrl,
      publicUrl: buildPublicUrl(this.config, objectKey),
      expiresInSec: this.config.presignExpiresSec,
    };
  }

  async confirmPresignedUpload(params: {
    organizationId: string;
    objectKey: string;
    expectedMimeType: string;
    expectedByteSize?: number;
    filename?: string;
  }): Promise<UploadBufferResult> {
    const safeKey = assertSafeObjectKey(params.objectKey, params.organizationId);
    const normalizedMime = params.expectedMimeType.trim().toLowerCase();

    const head = await this.headObject(safeKey);
    if (!head.exists) {
      throw new BadRequestException(
        'Uploaded object was not found in storage. Upload the file before confirming.',
      );
    }

    const actualSize = head.contentLength ?? 0;
    if (
      actualSize <= 0 ||
      actualSize > this.config.maxUploadBytes ||
      (params.expectedByteSize && actualSize !== params.expectedByteSize)
    ) {
      await this.deleteObject(safeKey).catch(() => undefined);
      throw new BadRequestException('Uploaded object size is invalid or does not match declared size.');
    }

    let buffer: Buffer;
    try {
      buffer = await this.getObjectBuffer(safeKey, this.config.maxUploadBytes);
    } catch (err) {
      await this.deleteObject(safeKey).catch(() => undefined);
      throw err;
    }

    try {
      let finalBuffer = buffer;
      if (normalizedMime === 'image/svg+xml') {
        finalBuffer = sanitizeSvgBuffer(buffer);
      } else {
        verifyFileMagicBytes(buffer, normalizedMime);
      }

      // Rewrite SVGs (canonical sanitized) and non-inline-safe objects with forced attachment disposition
      if (normalizedMime === 'image/svg+xml' || !INLINE_SAFE_MIMES.has(normalizedMime)) {
        await this.client.send(
          new PutObjectCommand({
            Bucket: this.config.bucket,
            Key: safeKey,
            Body: finalBuffer,
            ContentType: normalizedMime,
            ContentLength: finalBuffer.byteLength,
            ContentDisposition: buildSafeContentDisposition(
              normalizedMime,
              params.filename ?? safeKey,
            ),
            CacheControl: 'private, max-age=31536000, immutable',
            Metadata: {
              organizationId: params.organizationId,
              verified: 'true',
            },
          }),
        );
      }

      const sha256 = createHash('sha256').update(finalBuffer).digest('hex');
      return {
        bucket: this.config.bucket,
        objectKey: safeKey,
        publicUrl: buildPublicUrl(this.config, safeKey),
        sha256,
        byteSize: finalBuffer.byteLength,
        mimeType: normalizedMime,
      };
    } catch (err) {
      await this.deleteObject(safeKey).catch(() => undefined);
      throw err;
    }
  }

  async getObjectBuffer(objectKey: string, maxBytes = this.config.maxUploadBytes): Promise<Buffer> {
    const safeKey = assertSafeObjectKey(objectKey);
    const res = await this.client.send(
      new GetObjectCommand({
        Bucket: this.config.bucket,
        Key: safeKey,
      }),
    );

    const body = res.Body as
      | (AsyncIterable<Uint8Array> & { transformToByteArray?: () => Promise<Uint8Array> })
      | undefined;
    if (!body) {
      throw new BadRequestException('Uploaded object body is empty.');
    }

    if (typeof body[Symbol.asyncIterator] === 'function') {
      const chunks: Buffer[] = [];
      let total = 0;
      for await (const chunk of body) {
        const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        total += buf.byteLength;
        if (total > maxBytes) {
          throw new BadRequestException(`Uploaded object exceeds maximum size (${maxBytes} bytes).`);
        }
        chunks.push(buf);
      }
      return Buffer.concat(chunks);
    }

    if (typeof body.transformToByteArray === 'function') {
      const arr = await body.transformToByteArray();
      if (arr.byteLength > maxBytes) {
        throw new BadRequestException(`Uploaded object exceeds maximum size (${maxBytes} bytes).`);
      }
      return Buffer.from(arr);
    }

    throw new BadRequestException('Unsupported storage object stream.');
  }

  async getPresignedDownloadUrl(
    objectKey: string,
    expiresInSec?: number,
    opts?: { mimeType?: string; filename?: string; organizationId?: string },
  ): Promise<string> {
    const safeKey = assertSafeObjectKey(objectKey, opts?.organizationId);
    const normalizedMime = opts?.mimeType?.trim().toLowerCase();
    const command = new GetObjectCommand({
      Bucket: this.config.bucket,
      Key: safeKey,
      ...(normalizedMime ? { ResponseContentType: normalizedMime } : {}),
      ...(normalizedMime
        ? {
            ResponseContentDisposition: buildSafeContentDisposition(
              normalizedMime,
              opts?.filename ?? safeKey,
            ),
          }
        : {}),
    });
    return getSignedUrl(this.client, command, {
      expiresIn: expiresInSec ?? this.config.presignExpiresSec,
    });
  }

  async headObject(objectKey: string): Promise<{ exists: boolean; contentLength?: number; contentType?: string }> {
    const safeKey = assertSafeObjectKey(objectKey);
    try {
      const res = await this.client.send(
        new HeadObjectCommand({
          Bucket: this.config.bucket,
          Key: safeKey,
        }),
      );
      return {
        exists: true,
        contentLength: res.ContentLength,
        contentType: res.ContentType,
      };
    } catch {
      return { exists: false };
    }
  }

  async deleteObject(objectKey: string, organizationId?: string): Promise<void> {
    const safeKey = assertSafeObjectKey(objectKey, organizationId);
    await this.client.send(
      new DeleteObjectCommand({
        Bucket: this.config.bucket,
        Key: safeKey,
      }),
    );
  }
}
