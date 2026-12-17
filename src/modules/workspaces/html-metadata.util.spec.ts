import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractBrandMetadataFromHtml,
  extractProductMetadataFromHtml,
} from './html-metadata.util';

test('extractBrandMetadataFromHtml extracts title, theme color, description, and resolves logo URL', () => {
  const html = `
    <html>
      <head>
        <title>Velo Nord — Lightweight City Commuters</title>
        <meta property="og:site_name" content="Velo Nord &amp; Co" />
        <meta name="description" content="24-lb folding commuter e-bikes built for city rhythm." />
        <meta name="theme-color" content="#eb6308" />
        <link rel="icon" href="/assets/logo.png" />
      </head>
    </html>
  `;

  const meta = extractBrandMetadataFromHtml(html, 'https://www.velonord.com');
  assert.equal(meta.name, 'Velo Nord & Co');
  assert.equal(meta.domain, 'velonord.com');
  assert.equal(meta.primaryColor, '#EB6308');
  assert.equal(meta.logoUrl, 'https://www.velonord.com/assets/logo.png');
  assert.match(meta.description, /24-lb folding commuter/);
});

test('extractProductMetadataFromHtml parses OpenGraph product metadata and price', () => {
  const html = `
    <html>
      <head>
        <meta property="og:title" content="15% Vitamin C Glow Serum" />
        <meta property="og:site_name" content="Dewy Lab" />
        <meta property="og:description" content="Dermatologist-tested brightening serum." />
        <meta property="product:price:amount" content="42.50" />
        <meta property="product:price:currency" content="USD" />
        <meta property="og:image" content="https://cdn.dewylab.com/serum.jpg" />
      </head>
    </html>
  `;

  const product = extractProductMetadataFromHtml(html, 'https://dewylab.com/products/serum');
  assert.equal(product.name, '15% Vitamin C Glow Serum');
  assert.equal(product.brand, 'Dewy Lab');
  assert.equal(product.priceCents, 4250);
  assert.equal(product.priceDisplay, '$42.50');
  assert.equal(product.currency, 'USD');
  assert.equal(product.imageUrl, 'https://cdn.dewylab.com/serum.jpg');
});
