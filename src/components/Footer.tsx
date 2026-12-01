import { FormEvent, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';

interface FooterProps {
  onOpenTrial: () => void;
  onOpenAssistant: () => void;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function Footer({ onOpenTrial, onOpenAssistant }: FooterProps) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [subscribedEmail, setSubscribedEmail] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = email.trim();
    if (!cleaned) {
      setError('Please enter your work email address.');
      return;
    }
    if (!EMAIL_REGEX.test(cleaned)) {
      setError('Please enter a valid email address (e.g. alex@company.com).');
      return;
    }
    setError(null);
    setSubscribedEmail(cleaned);
    setEmail('');
  };

  return (
    <footer className="border-t border-slate-200 dark:border-slate-800/80 bg-white/70 dark:bg-[#05070d] pt-16 pb-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          {/* Brand Column */}
          <div className="lg:col-span-4">
            <a
              href="#telemetry"
              className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight text-slate-950 dark:text-white font-display"
            >
              <span
                aria-hidden="true"
                className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-900 dark:bg-emerald-500/15 border border-slate-800 dark:border-emerald-500/35"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4 text-emerald-400" fill="none">
                  <path
                    d="M3 12h4l2.5-6 4 12 2.5-6H21"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              <span>NeuralPulse AI</span>
            </a>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Predict revenue anomalies before they happen across Postgres, Snowflake, Stripe, and
              Slack.
            </p>
          </div>

          {/* Navigation Columns */}
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-2 lg:col-span-4">
            <div>
              <h3 className="text-xs font-semibold text-slate-900 dark:text-white">Platform</h3>
              <ul className="mt-4 space-y-2.5 text-sm text-slate-600 dark:text-slate-400">
                <li>
                  <a href="#telemetry" className="hover:text-emerald-500 transition-colors">
                    Live Telemetry
                  </a>
                </li>
                <li>
                  <a href="#features" className="hover:text-emerald-500 transition-colors">
                    Anomaly Radar
                  </a>
                </li>
                <li>
                  <a href="#pricing" className="hover:text-emerald-500 transition-colors">
                    Pricing
                  </a>
                </li>
                <li>
                  <a href="#faq" className="hover:text-emerald-500 transition-colors">
                    FAQ
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-slate-900 dark:text-white">Get Started</h3>
              <ul className="mt-4 space-y-2.5 text-sm text-slate-600 dark:text-slate-400">
                <li>
                  <button
                    type="button"
                    onClick={onOpenTrial}
                    className="hover:text-emerald-500 transition-colors cursor-pointer"
                  >
                    Start Free Trial
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={onOpenAssistant}
                    className="hover:text-emerald-500 transition-colors cursor-pointer"
                  >
                    Ask Gemini AI
                  </button>
                </li>
                <li>
                  <a href="#features" className="hover:text-emerald-500 transition-colors">
                    SOC2 Type II Security
                  </a>
                </li>
                <li>
                  <a href="#features" className="hover:text-emerald-500 transition-colors">
                    Integrations
                  </a>
                </li>
              </ul>
            </div>
          </div>

          {/* Newsletter Column */}
          <div className="lg:col-span-4">
            <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
              Release Notes &amp; Reliability Briefings
            </h3>
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
              Monthly engineering notes on revenue telemetry and predictive anomaly models. No spam.
            </p>

            {subscribedEmail ? (
              <div
                role="status"
                data-testid="newsletter-confirmed"
                className="mt-4 flex items-start gap-2.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3.5 text-sm text-emerald-700 dark:text-emerald-300"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
                <div>
                  <p className="font-semibold">You are subscribed</p>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                    Monthly briefings will be sent to <span className="font-mono">{subscribedEmail}</span>.
                  </p>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="mt-4">
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <label htmlFor="footer-newsletter-email" className="sr-only">
                    Work email address
                  </label>
                  <input
                    id="footer-newsletter-email"
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="alex@company.com"
                    aria-invalid={error ? 'true' : 'false'}
                    className="min-h-11 flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                  />
                  <button
                    type="submit"
                    className="min-h-11 rounded-xl bg-emerald-500 px-4 text-sm font-semibold text-slate-950 whitespace-nowrap hover:bg-emerald-400 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                  >
                    Subscribe
                  </button>
                </div>
                {error && (
                  <p role="alert" className="mt-2 text-xs font-medium text-red-500 dark:text-red-400">
                    {error}
                  </p>
                )}
              </form>
            )}
          </div>
        </div>

        <div className="mt-12 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pt-8 border-t border-slate-200/80 dark:border-slate-800/80 text-xs text-slate-500 dark:text-slate-400">
          <p>© {new Date().getFullYear()} NeuralPulse AI, Inc. All rights reserved.</p>
          <p>SOC2 Type II · AES-256 · Zero-Retention Telemetry Proxy</p>
        </div>
      </div>
    </footer>
  );
}
