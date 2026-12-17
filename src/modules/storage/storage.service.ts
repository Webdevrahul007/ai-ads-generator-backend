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

export function assertSafeSvgBuffer(buffer: Buffer): void {
  const text = buffer.toString('utf8');
  if (!/<svg\b/i.test(text)) {
    throw new BadRequestException('Invalid SVG document: missing <svg> root element.');
  }
  const unsafePatterns: RegExp[] = [
    /<script\b/i,
    /<\/script/i,
    /<foreignobject\b/i,
    /\bon[a-z]+\s*=/i,
    /javascript\s*:/i,
    /data\s*:\s*text\/html/i,
    /<iframe\b/i,
    /<object\b/i,
    /<embed\b/i,
  ];
  for (const pattern of unsafePatterns) {
    if (pattern.test(text)) {
      throw new BadRequestException('Uploaded SVG contains unsafe active or scripted content.');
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
    case 'application/json':
      try {
        JSON.parse(buffer.toString('utf8'));
      } catch {
        throw new BadRequestException('Invalid JSON payload.');
      }
      return;
    default:
      return;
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
    validateMimeAndSize(
      params.assetType,
      params.mimeType,
      params.buffer.byteLength,
      this.config.maxUploadBytes,
    );
    validateExtensionMatchesMime(params.filename, params.mimeType);
    verifyFileMagicBytes(params.buffer, params.mimeType);

    const objectKey = buildObjectKey({
      organizationId: params.organizationId,
      assetType: params.assetType,
      filename: params.filename,
      mimeType: params.mimeType,
    });

    const sha256 = createHash('sha256').update(params.buffer).digest('hex');

    await this.client.send(
      new PutObjectCommand({
        Bucket: this.config.bucket,
        Key: objectKey,
        Body: params.buffer,
        ContentType: params.mimeType,
        ContentLength: params.buffer.byteLength,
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
      byteSize: params.buffer.byteLength,
      mimeType: params.mimeType,
    };
  }

  async getPresignedUploadUrl(params: {
    organizationId: string;
    assetType: AssetType;
    filename: string;
    mimeType: string;
    byteSize: number;
  }): Promise<PresignedUploadResult> {
    validateMimeAndSize(
      params.assetType,
      params.mimeType,
      params.byteSize,
      this.config.maxUploadBytes,
    );
    validateExtensionMatchesMime(params.filename, params.mimeType);

    const objectKey = buildObjectKey({
      organizationId: params.organizationId,
      assetType: params.assetType,
      filename: params.filename,
      mimeType: params.mimeType,
    });

    const command = new PutObjectCommand({
      Bucket: this.config.bucket,
      Key: objectKey,
      ContentType: params.mimeType,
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

  async getPresignedDownloadUrl(objectKey: string, expiresInSec?: number): Promise<string> {
    const command = new GetObjectCommand({
      Bucket: this.config.bucket,
      Key: objectKey,
    });
    return getSignedUrl(this.client, command, {
      expiresIn: expiresInSec ?? this.config.presignExpiresSec,
    });
  }

  async headObject(objectKey: string): Promise<{ exists: boolean; contentLength?: number; contentType?: string }> {
    try {
      const res = await this.client.send(
        new HeadObjectCommand({
          Bucket: this.config.bucket,
          Key: objectKey,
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

  async deleteObject(objectKey: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({
        Bucket: this.config.bucket,
        Key: objectKey,
      }),
    );
  }
}
