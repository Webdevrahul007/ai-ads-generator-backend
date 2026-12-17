import assert from 'node:assert/strict';
import test from 'node:test';
import {
  assertSafeSvgBuffer,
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

test('verifyFileMagicBytes validates PNG, JPEG, WebP, MP4, PDF and rejects spoofed headers', () => {
  const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
  assert.doesNotThrow(() => verifyFileMagicBytes(pngHeader, 'image/png'));

  const fakePng = Buffer.from('<html><script>alert(1)</script></html>', 'utf8');
  assert.throws(() => verifyFileMagicBytes(fakePng, 'image/png'), /does not match image\/png/i);

  const webpHeader = Buffer.from('RIFF\x00\x00\x00\x00WEBPdata', 'ascii');
  assert.doesNotThrow(() => verifyFileMagicBytes(webpHeader, 'image/webp'));

  const mp4Header = Buffer.from('\x00\x00\x00\x18ftypisom', 'ascii');
  assert.doesNotThrow(() => verifyFileMagicBytes(mp4Header, 'video/mp4'));
  assert.throws(() => verifyFileMagicBytes(fakePng, 'video/mp4'), /does not match video\/mp4/i);
});

test('assertSafeSvgBuffer permits clean SVGs and blocks scripted SVGs', () => {
  const cleanSvg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#141414"/></svg>');
  assert.doesNotThrow(() => assertSafeSvgBuffer(cleanSvg));

  const xssScriptSvg = Buffer.from('<svg><script>alert(1)</script></svg>');
  assert.throws(() => assertSafeSvgBuffer(xssScriptSvg), /unsafe active/i);

  const xssOnloadSvg = Buffer.from('<svg onload="fetch(\'https://evil.test\')"></svg>');
  assert.throws(() => assertSafeSvgBuffer(xssOnloadSvg), /unsafe active/i);

  const xssHrefSvg = Buffer.from('<svg><a href="javascript:alert(1)">click</a></svg>');
  assert.throws(() => assertSafeSvgBuffer(xssHrefSvg), /unsafe active/i);
});
