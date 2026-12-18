import { createHmac } from 'node:crypto';
import { timingSafeEqualStrings } from '../../common/security/crypto.util';
import type { BillingCycle } from '../../database/entities/billing.entities';

export interface CreditTopupPack {
  id: string;
  credits: number;
  priceCents: number;
  label: string;
}

export interface ProrationCalculationInput {
  currentPlanMonthlyCents: number;
  currentPlanAnnualCents: number;
  currentBillingCycle: BillingCycle;
  currentMonthlyCredits: number;
  targetPlanMonthlyCents: number;
  targetPlanAnnualCents: number;
  targetBillingCycle: BillingCycle;
  targetMonthlyCredits: number;
  periodStart: Date;
  periodEnd: Date;
  now?: Date;
}

export interface ProrationCalculationResult {
  remainingRatio: number;
  unusedAmountCents: number;
  newPeriodChargeCents: number;
  netChargeCents: number;
  proratedCreditDelta: number;
  isUpgrade: boolean;
}

export function calculatePlanUpgradeProration(
  input: ProrationCalculationInput,
): ProrationCalculationResult {
  const nowMs = (input.now ?? new Date()).getTime();
  const startMs = input.periodStart.getTime();
  const endMs = input.periodEnd.getTime();

  const totalPeriodMs = Math.max(1, endMs - startMs);
  const remainingMs = Math.max(0, Math.min(totalPeriodMs, endMs - nowMs));
  const remainingRatio = Number((remainingMs / totalPeriodMs).toFixed(4));

  const currentTotalCents =
    input.currentBillingCycle === 'annual'
      ? input.currentPlanAnnualCents * 12
      : input.currentPlanMonthlyCents;
  const targetTotalCents =
    input.targetBillingCycle === 'annual'
      ? input.targetPlanAnnualCents * 12
      : input.targetPlanMonthlyCents;

  const unusedAmountCents = Math.round(currentTotalCents * remainingRatio);
  const newPeriodChargeCents = Math.round(targetTotalCents * remainingRatio);
  const netChargeCents = newPeriodChargeCents - unusedAmountCents;

  const creditDiff = input.targetMonthlyCredits - input.currentMonthlyCredits;
  const proratedCreditDelta =
    creditDiff > 0 ? Math.max(1, Math.round(creditDiff * remainingRatio)) : 0;

  return {
    remainingRatio,
    unusedAmountCents,
    newPeriodChargeCents,
    netChargeCents,
    proratedCreditDelta,
    isUpgrade: targetTotalCents >= currentTotalCents && netChargeCents >= 0,
  };
}

export function resolveCreditTopupPack(
  packId: string,
  configuredPacks: unknown,
): CreditTopupPack | null {
  if (!Array.isArray(configuredPacks)) return null;
  for (const item of configuredPacks) {
    if (!item || typeof item !== 'object') continue;
    const candidate = item as Record<string, unknown>;
    if (
      candidate.id === packId &&
      typeof candidate.credits === 'number' &&
      candidate.credits > 0 &&
      typeof candidate.priceCents === 'number' &&
      candidate.priceCents > 0
    ) {
      return {
        id: String(candidate.id),
        credits: Math.round(candidate.credits),
        priceCents: Math.round(candidate.priceCents),
        label:
          typeof candidate.label === 'string'
            ? candidate.label
            : `+${candidate.credits} Credits`,
      };
    }
  }
  return null;
}

export function calculatePaygOverageSummary(params: {
  monthOverageCents: number;
  monthOverageCredits: number;
  spendingCapCents: number;
  paygEnabled: boolean;
  centPerCredit?: number;
}) {
  const cap = Math.max(0, params.spendingCapCents);
  const spent = Math.max(0, params.monthOverageCents);
  const remainingCapCents = Math.max(0, cap - spent);
  const utilizationPct = cap > 0 ? Math.min(100, Math.round((spent / cap) * 100)) : 0;

  return {
    paygEnabled: params.paygEnabled,
    centPerCredit: params.centPerCredit ?? 12,
    spendingCapCents: cap,
    monthOverageCents: spent,
    monthOverageCredits: Math.max(0, params.monthOverageCredits),
    remainingCapCents,
    utilizationPct,
  };
}

export function validateSafeRedirectUrl(
  candidateUrl: string | undefined,
  allowedBaseUrls: string[],
  fallbackPath: string,
): string {
  const fallbackBase = allowedBaseUrls.find((u) => Boolean(u)) || 'http://localhost:3000';
  const defaultResolved = new URL(fallbackPath, fallbackBase).toString();

  if (!candidateUrl || !candidateUrl.trim()) {
    return defaultResolved;
  }

  let parsed: URL;
  try {
    parsed = new URL(candidateUrl.trim());
  } catch {
    return defaultResolved;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return defaultResolved;
  }

  if (parsed.username || parsed.password) {
    return defaultResolved;
  }

  const allowedOrigins = new Set(
    allowedBaseUrls
      .filter(Boolean)
      .map((raw) => {
        try {
          return new URL(raw).origin;
        } catch {
          return '';
        }
      })
      .filter(Boolean),
  );

  if (!allowedOrigins.has(parsed.origin)) {
    return defaultResolved;
  }

  return parsed.toString();
}

export function verifyHmacSha256Signature(
  rawBody: Buffer | string,
  signatureHeader: string | undefined,
  secret: string,
  encoding: 'hex' | 'base64' = 'hex',
): boolean {
  if (!secret || !signatureHeader) return false;
  const normalized = signatureHeader.replace(/^sha256=/i, '').trim();
  if (!normalized) return false;

  const expected = createHmac('sha256', secret).update(rawBody).digest(encoding);
  return timingSafeEqualStrings(normalized, expected);
}

export interface InvoicePdfInput {
  invoiceNumber: string;
  organizationName: string;
  billingEmail: string;
  companyName?: string | null;
  taxId?: string | null;
  description: string;
  paymentType: string;
  amountCents: number;
  currency: string;
  creditsGranted: number;
  status: string;
  issuedAt: Date;
  paidAt?: Date | null;
}

export function buildInvoicePdfDocument(input: InvoicePdfInput): Buffer {
  const amountFormatted = `${input.currency.toUpperCase()} ${(input.amountCents / 100).toFixed(2)}`;
  const issuedStr = input.issuedAt.toISOString().slice(0, 10);
  const paidStr = input.paidAt ? input.paidAt.toISOString().slice(0, 10) : 'Pending';

  const lines = [
    'ADCREX — TAX INVOICE / RECEIPT',
    '----------------------------------------------------------------',
    `Invoice Number:   ${input.invoiceNumber}`,
    `Issued Date:      ${issuedStr}`,
    `Paid Date:        ${paidStr}`,
    `Status:           ${input.status.toUpperCase()}`,
    '----------------------------------------------------------------',
    `Billed To:        ${input.companyName || input.organizationName}`,
    `Workspace:        ${input.organizationName}`,
    `Billing Email:    ${input.billingEmail}`,
    ...(input.taxId ? [`Tax / VAT ID:     ${input.taxId}`] : []),
    '----------------------------------------------------------------',
    `Line Item:        ${input.description}`,
    `Category:         ${input.paymentType}`,
    `Credits Granted:  ${input.creditsGranted}`,
    `Total Amount:     ${amountFormatted}`,
    '----------------------------------------------------------------',
    'Thank you for scaling your creative studio with AdCrex.',
  ];

  const streamOps = ['BT', '/F1 11 Tf', '54 740 Td', '16 TL'];
  lines.forEach((line, idx) => {
    const escaped = escapePdfLiteral(line);
    if (idx === 0) {
      streamOps.push(`/F2 15 Tf (${escaped}) Tj /F1 11 Tf T*`);
    } else {
      streamOps.push(`(${escaped}) Tj T*`);
    }
  });
  streamOps.push('ET');
  const contentStream = `${streamOps.join('\n')}\n`;

  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>\nendobj\n',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
    `6 0 obj\n<< /Length ${Buffer.byteLength(contentStream, 'utf8')} >>\nstream\n${contentStream}endstream\nendobj\n`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }

  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, 'utf8');
}

function escapePdfLiteral(value: string): string {
  return value
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .slice(0, 96);
}
