import { useState } from 'react';
import { ChevronDown } from 'lucide-react';

interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'how-prediction-works',
    question: 'How does NeuralPulse AI predict revenue anomalies before they compound?',
    answer:
      'NeuralPulse AI continuously baselines revenue velocity, checkout authorization rates, and API latency across 24H, 7D, and 30D seasonal patterns at 18ms average latency. When multivariate drift appears—such as a regional Stripe webhook timeout or a database lock—it surfaces the root-cause stream and triggers automated recovery webhooks before revenue drops escalate.',
  },
  {
    id: 'supported-integrations',
    question: 'Which databases, billing providers, and alerting tools are supported?',
    answer:
      'NeuralPulse AI natively supports PostgreSQL read replicas, Snowflake data warehouses, Stripe billing and webhook streams, Slack channel routing, PagerDuty escalation, and custom HMAC-signed HTTP Webhooks for automated remediation.',
  },
  {
    id: 'production-latency',
    question: 'Does connecting NeuralPulse AI add latency to our checkout or database?',
    answer:
      'No. NeuralPulse AI reads asynchronously from read-only replicas, warehouse query metadata, and webhook mirror streams. It never sits in the synchronous customer payment path and adds zero milliseconds to checkout execution.',
  },
  {
    id: 'security-soc2',
    question: 'How do you handle sensitive financial data and SOC2 compliance?',
    answer:
      'NeuralPulse AI is SOC2 Type II audited, encrypts all aggregates with AES-256 at rest and TLS 1.3 in transit, and runs through a Zero-Retention read-only proxy so raw customer PII or cardholder payloads never leave your infrastructure.',
  },
  {
    id: 'billing-changes',
    question: 'How does the 20% annual billing discount and free trial work?',
    answer:
      'Every Starter and Growth workspace starts with a full 14-day free trial with no setup fee. Switching to annual billing saves 20% ($23/mo on Starter or $71/mo on Growth, billed yearly), and you can upgrade or downgrade tiers at any time.',
  },
  {
    id: 'onboarding-time',
    question: 'How long does it take to deploy and see live telemetry?',
    answer:
      'Most teams connect Stripe and PostgreSQL in under five minutes. NeuralPulse AI backfills 30 days of historical baselines automatically so your Anomaly Radar is calibrated immediately without manual threshold tuning.',
  },
];

export function FaqSection() {
  const [openId, setOpenId] = useState<string | null>(FAQ_ITEMS[0].id);

  const toggleItem = (id: string) => {
    setOpenId((prev) => (prev === id ? null : id));
  };

  return (
    <section
      id="faq"
      className="reveal-section py-20 sm:py-28 border-t border-slate-200/70 dark:border-slate-800/70"
    >
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <div>
          <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            Frequently Asked Questions
          </p>
          <h2 className="mt-3 text-balance font-display text-3xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-4xl">
            Technical answers for revenue and platform teams
          </h2>
        </div>

        <div className="mt-10 divide-y divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800">
          {FAQ_ITEMS.map((item) => {
            const isOpen = openId === item.id;
            const panelId = `faq-panel-${item.id}`;
            return (
              <div key={item.id}>
                <h3>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => toggleItem(item.id)}
                    className="flex w-full items-center justify-between gap-4 py-5 text-left text-base font-semibold text-slate-950 dark:text-white hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded-md"
                  >
                    <span>{item.question}</span>
                    <ChevronDown
                      aria-hidden="true"
                      className={`h-5 w-5 shrink-0 text-slate-500 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-emerald-500' : ''
                      }`}
                    />
                  </button>
                </h3>
                <div
                  id={panelId}
                  role="region"
                  hidden={!isOpen}
                  className="pb-5 pr-8 text-sm leading-relaxed text-slate-600 dark:text-slate-300"
                >
                  {item.answer}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
