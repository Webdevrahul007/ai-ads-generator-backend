import type {
  UpgradeBillingCycle,
  UpgradeDialogPlan,
  UpgradePlanId,
} from '../types';

export const UPGRADE_DIALOG_PLANS: readonly UpgradeDialogPlan[] = [
  {
    id: 'starter',
    name: 'Starter',
    rank: 0,
    monthlyPrice: 39,
    annualPrice: 31,
    badgeText: '150 credits',
    badgeTone: 'blue',
    description: 'For solo founders testing their first UGC and static ad creatives.',
    features: [
      '1 Brand Kit + URL import',
      '1,500+ AI Avatars',
      '1080p MP4 & PNG exports',
    ],
  },
  {
    id: 'growth',
    name: 'Growth',
    rank: 1,
    monthlyPrice: 89,
    annualPrice: 71,
    badgeText: '500 credits',
    badgeTone: 'neutral',
    description: 'For DTC brands scaling daily creatives across Meta, TikTok, and YouTube.',
    features: [
      '500 credits/mo + 5 Brand Kits',
      'Your Own Avatar (Pro)',
      'Competitor Spy + Shopify sync',
    ],
    emphasizeFeatures: true,
  },
  {
    id: 'agency',
    name: 'Agency',
    rank: 2,
    monthlyPrice: 249,
    annualPrice: 199,
    badgeText: 'Recommended',
    badgeTone: 'mint',
    description: 'For performance teams managing multiple client ad accounts and seats.',
    features: [
      '2,000 credits/mo + Unlimited Kits',
      '5 team seats + Direct Ad Publish',
      'Priority 4K render queue',
    ],
    emphasizeFeatures: true,
  },
] as const;

export function calculateCreditUsagePercent(remaining: number, total: number): number {
  if (total <= 0) return 0;
  const clamped = Math.max(0, Math.min(remaining, total));
  return Math.round((clamped / total) * 100);
}

export function getPlanDisplayPrice(
  monthlyPrice: number,
  annualPrice: number,
  cycle: 'monthly' | 'annual',
): number {
  return cycle === 'annual' ? annualPrice : monthlyPrice;
}

export function getUpgradePlanById(planId: UpgradePlanId): UpgradeDialogPlan {
  return (
    UPGRADE_DIALOG_PLANS.find((plan) => plan.id === planId) ?? UPGRADE_DIALOG_PLANS[1]
  );
}

export function getDefaultSelectedUpgradePlan(currentPlanId: UpgradePlanId): UpgradePlanId {
  if (currentPlanId === 'starter') return 'growth';
  return 'agency';
}

export function getUpgradePlanPrice(
  planId: UpgradePlanId,
  billingCycle: UpgradeBillingCycle,
): number {
  const plan = getUpgradePlanById(planId);
  return billingCycle === 'annual' ? plan.annualPrice : plan.monthlyPrice;
}

export function getUpgradePlanCardPillLabel(
  planId: UpgradePlanId,
  selectedPlanId: UpgradePlanId,
  currentPlanId: UpgradePlanId,
): string {
  const plan = getUpgradePlanById(planId);
  const current = getUpgradePlanById(currentPlanId);

  if (planId === currentPlanId) {
    return 'Current Plan';
  }
  if (planId === selectedPlanId) {
    return plan.rank > current.rank ? 'Selected Upgrade' : `Selected ${plan.name}`;
  }
  return plan.rank < current.rank
    ? `Downgrade to ${plan.name}`
    : `Select ${plan.name}`;
}

export function getUpgradeDueSummary(
  selectedPlanId: UpgradePlanId,
  currentPlanId: UpgradePlanId,
  billingCycle: UpgradeBillingCycle,
  nextBillingDate: string,
): string {
  const selected = getUpgradePlanById(selectedPlanId);
  const current = getUpgradePlanById(currentPlanId);
  const targetPrice = getUpgradePlanPrice(selectedPlanId, billingCycle);
  const currentPrice = getUpgradePlanPrice(currentPlanId, billingCycle);
  const suffix = billingCycle === 'monthly' ? '/mo' : '/mo billed annually';

  if (selected.rank > current.rank) {
    const dueToday = Math.max(0, targetPrice - currentPrice).toFixed(2);
    return `Due today: $${dueToday} prorated for ${selected.name} ($${targetPrice}${suffix})`;
  }
  if (selected.rank < current.rank) {
    return `Change takes effect on ${nextBillingDate} ($${targetPrice}${suffix})`;
  }
  return `No charge today — remaining on ${selected.name} ($${targetPrice}${suffix})`;
}

export function getUpgradeConfirmLabel(
  selectedPlanId: UpgradePlanId,
  currentPlanId: UpgradePlanId,
  confirmed: boolean,
): string {
  if (confirmed) return 'Plan Updated!';
  const selected = getUpgradePlanById(selectedPlanId);
  const current = getUpgradePlanById(currentPlanId);

  if (selected.rank > current.rank) return `Upgrade to ${selected.name}`;
  if (selected.rank < current.rank) return `Switch to ${selected.name}`;
  return `Keep ${selected.name} Plan`;
}

export function isDeclinedTestCard(cardLast4: string): boolean {
  const digits = cardLast4.replace(/\D/g, '').slice(-4);
  return digits === '0000' || digits === '0002' || digits === '0341';
}

export function getPlanCreditsAllocation(planId: UpgradePlanId): number {
  if (planId === 'starter') return 150;
  if (planId === 'agency') return 2000;
  return 500;
}

export function getPlanOutcomePerks(planId: UpgradePlanId): readonly [string, string, string] {
  if (planId === 'starter') {
    return [
      '150 monthly credits for UGC, Image & Video Ads',
      '2 Brand Kits & Shopify store sync',
      '500+ AI avatars & 1080p MP4 exports',
    ];
  }
  if (planId === 'agency') {
    return [
      '2,000 monthly credits across all AI ad studios',
      'Unlimited Brand Kits & 10 team seats',
      '4K Veo video renders & direct ad publishing',
    ];
  }
  return [
    '500 monthly credits for UGC, Image & Video Ads',
    '5 Brand Kits & Your Own Avatar (Pro)',
    'Competitor Spy & Shopify store sync',
  ];
}

export function formatCheckoutMoney(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

export function buildPlanPurchaseSuccessOutcome(params: {
  planId: UpgradePlanId;
  billingCycle: UpgradeBillingCycle;
  previousPlanName: string;
  cardBrand: string;
  cardLast4: string;
  companyName: string;
  billingEmail: string;
  autoRenew: boolean;
  paidOnDate?: string;
  nextRenewalDate?: string;
  invoiceNumber?: string;
}) {
  const plan = getUpgradePlanById(params.planId);
  const price = getUpgradePlanPrice(params.planId, params.billingCycle);
  const creditsUnlocked = getPlanCreditsAllocation(params.planId);

  return {
    status: 'success' as const,
    planId: params.planId,
    planName: `${plan.name} Plan`,
    previousPlanName: params.previousPlanName,
    billingCycle: params.billingCycle,
    amountFormatted: formatCheckoutMoney(price),
    creditsUnlocked,
    invoiceId: params.invoiceNumber ?? '#ADC-2026-8841',
    cardBrand: params.cardBrand,
    cardLast4: params.cardLast4,
    paidOrAttemptedAt: params.paidOnDate ?? 'Dec 16, 2026',
    nextRenewalDate: params.nextRenewalDate ?? 'Jan 16, 2027',
    autoRenew: params.autoRenew,
    companyName: params.companyName,
    billingEmail: params.billingEmail,
  };
}

export function buildPlanPurchaseFailedOutcome(params: {
  attemptedPlanId: UpgradePlanId;
  billingCycle: UpgradeBillingCycle;
  existingPlanName: string;
  cardBrand: string;
  cardLast4: string;
  companyName: string;
  billingEmail: string;
  attemptedAt?: string;
  declineCode?: string;
}) {
  const plan = getUpgradePlanById(params.attemptedPlanId);
  const price = getUpgradePlanPrice(params.attemptedPlanId, params.billingCycle);
  const code = params.declineCode ?? 'do_not_honor';

  return {
    status: 'failed' as const,
    planId: params.attemptedPlanId,
    planName: `${plan.name} Plan`,
    previousPlanName: params.existingPlanName,
    billingCycle: params.billingCycle,
    amountFormatted: formatCheckoutMoney(price),
    creditsUnlocked: getPlanCreditsAllocation(params.attemptedPlanId),
    invoiceId: '#ADC-2026-8841',
    cardBrand: params.cardBrand,
    cardLast4: params.cardLast4,
    paidOrAttemptedAt: params.attemptedAt ?? 'Dec 16, 04:52 UTC',
    nextRenewalDate: 'Jan 16, 2027',
    autoRenew: true,
    companyName: params.companyName,
    billingEmail: params.billingEmail,
    declineCode: code,
    declineTitle: `Card declined by issuing bank (${code})`,
    declineDetail:
      'Your bank may require 3D Secure verification, have insufficient funds, or block recurring international SaaS charges.',
  };
}
