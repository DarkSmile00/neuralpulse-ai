import { useEffect, useRef, useState } from 'react';
import { MessageSquare } from 'lucide-react';
import {
  BillingCycle,
  PRICING_PLANS,
  PlanId,
  calculatePlanPrice,
} from '../utils/pricing';

interface PricingSectionProps {
  onSelectPlan: (planId: PlanId, cycle: BillingCycle) => void;
  onAskPricingAi: () => void;
}

function AnimatedPriceNumber({ value }: { value: number }) {
  const [displayed, setDisplayed] = useState(value);
  const currentRef = useRef(value);

  useEffect(() => {
    const startVal = currentRef.current;
    const endVal = value;
    if (startVal === endVal) return;

    const startTime = performance.now();
    const duration = 280;
    let rafId = 0;

    const step = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = Math.round(startVal + (endVal - startVal) * eased);
      currentRef.current = next;
      setDisplayed(next);
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [value]);

  return <span className="font-mono-tabular">${displayed}</span>;
}

export function PricingSection({ onSelectPlan, onAskPricingAi }: PricingSectionProps) {
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('monthly');

  return (
    <section
      id="pricing"
      className="reveal-section py-20 sm:py-28 border-t border-slate-200/70 dark:border-slate-800/70"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              Transparent Pricing · 14-Day Free Trial
            </p>
            <h2 className="mt-3 text-balance font-display text-3xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-4xl">
              Predictable plans built for growing revenue teams
            </h2>
            <p className="mt-3 text-base text-slate-600 dark:text-slate-300">
              Start in under 5 minutes with read-only connectors. Switch plans or cancel anytime.
            </p>
          </div>

          {/* Monthly / Yearly Toggle (20% discount) */}
          <div className="flex items-center gap-3 shrink-0">
            <div
              role="group"
              aria-label="Billing cycle"
              className="inline-flex items-center rounded-xl bg-slate-100 dark:bg-slate-900 p-1 border border-slate-200 dark:border-slate-800"
            >
              <button
                type="button"
                aria-pressed={billingCycle === 'monthly'}
                onClick={() => setBillingCycle('monthly')}
                className={`rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap transition-all duration-150 cursor-pointer ${
                  billingCycle === 'monthly'
                    ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                aria-pressed={billingCycle === 'yearly'}
                onClick={() => setBillingCycle('yearly')}
                className={`rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap transition-all duration-150 cursor-pointer ${
                  billingCycle === 'yearly'
                    ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Yearly · Save 20%
              </button>
            </div>
          </div>
        </div>

        {/* 3 Pricing Tiers */}
        <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-3 items-stretch">
          {PRICING_PLANS.map((plan) => {
            const computed = calculatePlanPrice(plan.monthlyPrice, billingCycle);
            const isHighlighted = plan.highlighted;

            return (
              <div
                key={plan.id}
                data-testid={`plan-card-${plan.id}`}
                className={`pricing-card rounded-2xl p-6 sm:p-7 flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5 ${
                  isHighlighted
                    ? 'bg-white dark:bg-slate-900/90 border-2 border-emerald-500/80 shadow-xl shadow-emerald-500/10'
                    : 'glass-surface'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-xl font-bold text-slate-950 dark:text-white">
                      {plan.name}
                    </h3>
                    {isHighlighted && (
                      <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                        Most Popular
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                    {plan.audience}
                  </p>

                  {/* Price Figure */}
                  <div className="mt-6 pb-6 border-b border-slate-200/80 dark:border-slate-800/80">
                    {computed.displayMonthly !== null ? (
                      <>
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-4xl font-bold tracking-tight text-slate-950 dark:text-white">
                            <AnimatedPriceNumber value={computed.displayMonthly} />
                          </span>
                          <span className="text-sm text-slate-500 dark:text-slate-400">/mo</span>
                        </div>
                        <p className="mt-1.5 text-xs font-mono-tabular text-slate-500 dark:text-slate-400 min-h-4">
                          {billingCycle === 'yearly'
                            ? `Billed $${computed.annualTotal}/yr · Save $${computed.annualSavings}/yr (20% off)`
                            : 'Billed monthly · Switch to yearly for 20% off'}
                        </p>
                      </>
                    ) : (
                      <>
                        <div className="text-4xl font-bold tracking-tight text-slate-950 dark:text-white font-display">
                          Custom
                        </div>
                        <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 min-h-4">
                          Volume stream commitments &amp; dedicated VPC deployment
                        </p>
                      </>
                    )}
                  </div>

                  {/* Concrete Limits Matrix */}
                  <dl className="mt-6 space-y-3.5 text-sm">
                    {plan.limits.map((row) => (
                      <div key={row.label} className="flex items-start justify-between gap-4">
                        <dt className="text-slate-600 dark:text-slate-400">{row.label}</dt>
                        <dd className="text-right font-medium text-slate-900 dark:text-slate-100 font-mono-tabular text-xs sm:text-[13px]">
                          {row.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>

                <div className="mt-8 pt-6 border-t border-slate-200/80 dark:border-slate-800/80">
                  <button
                    type="button"
                    onClick={() => onSelectPlan(plan.id, billingCycle)}
                    className={`flex min-h-11 w-full items-center justify-center rounded-xl px-4 py-2.5 text-sm font-semibold whitespace-nowrap transition-all duration-150 active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                      isHighlighted
                        ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                        : 'border border-slate-300 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-950/60 text-slate-900 dark:text-white hover:border-emerald-500/60 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                    }`}
                  >
                    {plan.ctaLabel}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Section-triggered AI pricing comparison link */}
        <div className="mt-8 flex flex-wrap items-center justify-start gap-x-6 gap-y-3 rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-white/60 dark:bg-slate-900/40 px-5 py-4 lg:pr-52">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Not sure whether Starter or Growth fits your telemetry volume?
          </p>
          <button
            type="button"
            onClick={onAskPricingAi}
            className="inline-flex items-center gap-2 text-sm font-semibold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap cursor-pointer"
          >
            <MessageSquare className="h-4 w-4" aria-hidden="true" />
            Compare Starter vs Growth with Gemini AI
          </button>
        </div>
      </div>
    </section>
  );
}
