import test from 'node:test';
import assert from 'node:assert/strict';
import { PRICING_PLANS, calculatePlanPrice } from './pricing';

test('monthly pricing matches exact Starter ($29) and Growth ($89) rates', () => {
  const starter = PRICING_PLANS.find((p) => p.id === 'starter')!;
  const growth = PRICING_PLANS.find((p) => p.id === 'growth')!;
  const enterprise = PRICING_PLANS.find((p) => p.id === 'enterprise')!;

  assert.equal(calculatePlanPrice(starter.monthlyPrice, 'monthly').displayMonthly, 29);
  assert.equal(calculatePlanPrice(growth.monthlyPrice, 'monthly').displayMonthly, 89);
  assert.equal(calculatePlanPrice(enterprise.monthlyPrice, 'monthly').displayMonthly, null);
  assert.equal(growth.highlighted, true);
});

test('yearly billing applies 20% discount and reports positive annual savings', () => {
  const starterYearly = calculatePlanPrice(29, 'yearly');
  assert.equal(starterYearly.displayMonthly, 23);
  assert.equal(starterYearly.annualTotal, 276);
  assert.equal(starterYearly.annualSavings, 72);

  const growthYearly = calculatePlanPrice(89, 'yearly');
  assert.equal(growthYearly.displayMonthly, 71);
  assert.equal(growthYearly.annualTotal, 852);
  assert.equal(growthYearly.annualSavings, 216);
});
