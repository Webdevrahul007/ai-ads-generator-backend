import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPlanPurchaseFailedOutcome,
  buildPlanPurchaseSuccessOutcome,
  formatCheckoutMoney,
  getPlanCreditsAllocation,
  getPlanOutcomePerks,
  isDeclinedTestCard,
} from './billing';

test('isDeclinedTestCard identifies declined test endings and accepts valid cards', () => {
  assert.equal(isDeclinedTestCard('0000'), true);
  assert.equal(isDeclinedTestCard('0002'), true);
  assert.equal(isDeclinedTestCard('0341'), true);
  assert.equal(isDeclinedTestCard('4242'), false);
  assert.equal(isDeclinedTestCard('8819'), false);
});

test('plan purchase outcome builders produce exact success and failed checkout records', () => {
  assert.equal(formatCheckoutMoney(89), '$89.00');
  assert.equal(getPlanCreditsAllocation('starter'), 150);
  assert.equal(getPlanCreditsAllocation('growth'), 500);
  assert.equal(getPlanCreditsAllocation('agency'), 2000);

  const success = buildPlanPurchaseSuccessOutcome({
    planId: 'growth',
    billingCycle: 'monthly',
    previousPlanName: 'Starter Plan',
    cardBrand: 'Visa',
    cardLast4: '4242',
    companyName: 'Velo Nord AB',
    billingEmail: 'billing@velonord.com',
    autoRenew: true,
  });

  assert.equal(success.status, 'success');
  assert.equal(success.planName, 'Growth Plan');
  assert.equal(success.amountFormatted, '$89.00');
  assert.equal(success.creditsUnlocked, 500);
  assert.equal(success.invoiceId, '#ADC-2026-8841');
  assert.equal(success.paidOrAttemptedAt, 'Dec 16, 2026');
  assert.equal(success.nextRenewalDate, 'Jan 16, 2027');

  const failed = buildPlanPurchaseFailedOutcome({
    attemptedPlanId: 'growth',
    billingCycle: 'monthly',
    existingPlanName: 'Starter Plan',
    cardBrand: 'Visa',
    cardLast4: '4242',
    companyName: 'Velo Nord AB',
    billingEmail: 'billing@velonord.com',
  });

  assert.equal(failed.status, 'failed');
  assert.equal(failed.planName, 'Growth Plan');
  assert.equal(failed.previousPlanName, 'Starter Plan');
  assert.equal(failed.amountFormatted, '$89.00');
  assert.equal(failed.declineCode, 'do_not_honor');
  assert.equal(failed.declineTitle, 'Card declined by issuing bank (do_not_honor)');
});

test('getPlanOutcomePerks returns 3 concise perks per tier', () => {
  assert.equal(getPlanOutcomePerks('starter').length, 3);
  assert.equal(getPlanOutcomePerks('growth').length, 3);
  assert.equal(getPlanOutcomePerks('agency').length, 3);
  assert.match(getPlanOutcomePerks('agency')[0], /2,000 monthly credits/);
});
