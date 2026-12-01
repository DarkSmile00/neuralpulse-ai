export type BillingCycle = 'monthly' | 'yearly';
export type PlanId = 'starter' | 'growth' | 'enterprise';

export interface PricingPlan {
  id: PlanId;
  name: string;
  audience: string;
  monthlyPrice: number | null; // null = Custom
  highlighted: boolean;
  ctaLabel: string;
  limits: { label: string; value: string }[];
}

export interface ComputedPrice {
  displayMonthly: number | null;
  annualTotal: number | null;
  annualSavings: number | null;
}

export const ANNUAL_DISCOUNT_RATE = 0.2;

export const PRICING_PLANS: PricingPlan[] = [
  {
    id: 'starter',
    name: 'Starter',
    audience: 'For early-stage product and revenue teams',
    monthlyPrice: 29,
    highlighted: false,
    ctaLabel: 'Start Starter Trial',
    limits: [
      { label: 'Active Telemetry Streams', value: 'Up to 25' },
      { label: 'Anomaly Detection Window', value: 'Sub-minute' },
      { label: 'Data Connectors', value: 'Postgres, Stripe' },
      { label: 'Alert Channels', value: 'Slack & Email' },
      { label: 'Metric Retention', value: '30 days' },
    ],
  },
  {
    id: 'growth',
    name: 'Growth',
    audience: 'For scaling SaaS and commerce revenue operations',
    monthlyPrice: 89,
    highlighted: true,
    ctaLabel: 'Start Growth Trial',
    limits: [
      { label: 'Active Telemetry Streams', value: 'Up to 500' },
      { label: 'Anomaly Detection Window', value: 'Real-time (18ms avg)' },
      { label: 'Data Connectors', value: 'Postgres, Snowflake, Stripe' },
      { label: 'Alerting & Automation', value: 'Slack, Webhooks & AI Recovery' },
      { label: 'Natural Language to SQL', value: 'Unlimited queries' },
      { label: 'Metric Retention', value: '12 months' },
    ],
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    audience: 'For global multi-region infrastructure and finance teams',
    monthlyPrice: null,
    highlighted: false,
    ctaLabel: 'Contact Sales',
    limits: [
      { label: 'Active Telemetry Streams', value: 'Unlimited' },
      { label: 'Deployment Model', value: 'Dedicated VPC / Private Proxy' },
      { label: 'Compliance & Access', value: 'SOC2 Type II, SSO/SAML, RBAC' },
      { label: 'Availability SLA', value: '99.99% uptime guarantee' },
      { label: 'Engineering Support', value: 'Dedicated Solutions Engineer' },
    ],
  },
];

export function calculatePlanPrice(
  monthlyPrice: number | null,
  cycle: BillingCycle
): ComputedPrice {
  if (monthlyPrice === null) {
    return {
      displayMonthly: null,
      annualTotal: null,
      annualSavings: null,
    };
  }

  if (cycle === 'monthly') {
    return {
      displayMonthly: monthlyPrice,
      annualTotal: monthlyPrice * 12,
      annualSavings: 0,
    };
  }

  const discountedMonthly = Math.round(monthlyPrice * (1 - ANNUAL_DISCOUNT_RATE));
  const annualTotal = discountedMonthly * 12;
  const annualSavings = monthlyPrice * 12 - annualTotal;

  return {
    displayMonthly: discountedMonthly,
    annualTotal,
    annualSavings,
  };
}
