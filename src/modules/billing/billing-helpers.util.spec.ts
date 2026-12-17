import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import test from 'node:test';
import {
  buildInvoicePdfDocument,
  calculatePaygOverageSummary,
  calculatePlanUpgradeProration,
  resolveCreditTopupPack,
  validateSafeRedirectUrl,
  verifyHmacSha256Signature,
} from './billing-helpers.util';

test('calculatePlanUpgradeProration computes mid-cycle upgrade net charge and prorated credits', () => {
  const start = new Date('2026-12-01T00:00:00.000Z');
  const end = new Date('2026-12-31T00:00:00.000Z');
  const mid = new Date('2026-12-16T00:00:00.000Z'); // 50% remaining

  const result = calculatePlanUpgradeProration({
    currentPlanMonthlyCents: 3900,
    currentPlanAnnualCents: 3100,
    currentBillingCycle: 'monthly',
    currentMonthlyCredits: 150,
    targetPlanMonthlyCents: 8900,
    targetPlanAnnualCents: 7100,
    targetBillingCycle: 'monthly',
    targetMonthlyCredits: 500,
    periodStart: start,
    periodEnd: end,
    now: mid,
  });

  assert.equal(result.remainingRatio, 0.5);
  assert.equal(result.unusedAmountCents, 1950);
  assert.equal(result.newPeriodChargeCents, 4450);
  assert.equal(result.netChargeCents, 2500);
  assert.equal(result.proratedCreditDelta, 175);
  assert.equal(result.isUpgrade, true);
});

test('calculatePlanUpgradeProration computes downgrade with 0 prorated credit delta', () => {
  const start = new Date('2026-12-01T00:00:00.000Z');
  const end = new Date('2026-12-31T00:00:00.000Z');
  const mid = new Date('2026-12-16T00:00:00.000Z');

  const result = calculatePlanUpgradeProration({
    currentPlanMonthlyCents: 24900,
    currentPlanAnnualCents: 19900,
    currentBillingCycle: 'monthly',
    currentMonthlyCredits: 2000,
    targetPlanMonthlyCents: 8900,
    targetPlanAnnualCents: 7100,
    targetBillingCycle: 'monthly',
    targetMonthlyCredits: 500,
    periodStart: start,
    periodEnd: end,
    now: mid,
  });

  assert.equal(result.isUpgrade, false);
  assert.equal(result.proratedCreditDelta, 0);
  assert.ok(result.netChargeCents < 0);
});

test('resolveCreditTopupPack validates configured pack IDs and ignores invalid entries', () => {
  const packs = [
    { id: 'pack-250', credits: 250, priceCents: 2900, label: '+250 Credits ($29)' },
    { id: 'pack-500', credits: 500, priceCents: 1900, label: '+500 Credits ($19)' },
  ];

  const found = resolveCreditTopupPack('pack-500', packs);
  assert.deepEqual(found, {
    id: 'pack-500',
    credits: 500,
    priceCents: 1900,
    label: '+500 Credits ($19)',
  });
  assert.equal(resolveCreditTopupPack('unknown-pack', packs), null);
});

test('calculatePaygOverageSummary calculates remaining spending cap and utilization percentage', () => {
  const summary = calculatePaygOverageSummary({
    monthOverageCents: 12000,
    monthOverageCredits: 1000,
    spendingCapCents: 50000,
    paygEnabled: true,
  });

  assert.equal(summary.remainingCapCents, 38000);
  assert.equal(summary.utilizationPct, 24);
  assert.equal(summary.paygEnabled, true);
});

test('validateSafeRedirectUrl allows same-origin redirects and blocks external open redirects', () => {
  const bases = ['https://app.adcrex.io', 'http://localhost:3000'];

  assert.equal(
    validateSafeRedirectUrl('https://app.adcrex.io/billing?ok=1', bases, '/billing'),
    'https://app.adcrex.io/billing?ok=1',
  );
  assert.equal(
    validateSafeRedirectUrl('https://evil-phishing.example/steal', bases, '/billing'),
    'https://app.adcrex.io/billing',
  );
  assert.equal(
    validateSafeRedirectUrl('javascript:alert(1)', bases, '/billing'),
    'https://app.adcrex.io/billing',
  );
});

test('verifyHmacSha256Signature validates hex and base64 HMAC signatures cleanly', () => {
  const payload = Buffer.from('{"id":"evt_123","status":"completed"}', 'utf8');
  const secret = 'whsec_test_secret_12345';

  const hexSig = createHmac('sha256', secret).update(payload).digest('hex');
  assert.equal(verifyHmacSha256Signature(payload, `sha256=${hexSig}`, secret, 'hex'), true);
  assert.equal(verifyHmacSha256Signature(payload, 'sha256=deadbeef', secret, 'hex'), false);

  const b64Sig = createHmac('sha256', secret).update(payload).digest('base64');
  assert.equal(verifyHmacSha256Signature(payload, b64Sig, secret, 'base64'), true);
});

test('buildInvoicePdfDocument produces a valid PDF 1.4 binary with invoice details', () => {
  const pdf = buildInvoicePdfDocument({
    invoiceNumber: 'INV-2026-0042',
    organizationName: 'Lumiere Beauty',
    billingEmail: 'finance@lumiere.co',
    companyName: 'Lumiere Labs Inc.',
    taxId: 'US-99-123456',
    description: 'Growth Plan (monthly)',
    paymentType: 'subscription',
    amountCents: 8900,
    currency: 'USD',
    creditsGranted: 500,
    status: 'paid',
    issuedAt: new Date('2026-12-17T00:00:00.000Z'),
    paidAt: new Date('2026-12-17T00:01:00.000Z'),
  });

  const ascii = pdf.toString('utf8');
  assert.ok(ascii.startsWith('%PDF-1.4\n'));
  assert.ok(ascii.includes('xref\n'));
  assert.ok(ascii.includes('%%EOF\n'));
  assert.ok(ascii.includes('INV-2026-0042'));
  assert.ok(ascii.includes('USD 89.00'));
});
