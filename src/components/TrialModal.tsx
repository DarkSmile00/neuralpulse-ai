import { FormEvent, useEffect, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { BillingCycle, PlanId } from '../utils/pricing';

interface TrialModalProps {
  isOpen: boolean;
  initialPlan: PlanId;
  initialCycle: BillingCycle;
  onClose: () => void;
}

const DATA_STACK_OPTIONS = ['PostgreSQL', 'Snowflake', 'Stripe', 'Slack'] as const;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function TrialModal({
  isOpen,
  initialPlan,
  initialCycle,
  onClose,
}: TrialModalProps) {
  const [fullName, setFullName] = useState('');
  const [workEmail, setWorkEmail] = useState('');
  const [company, setCompany] = useState('');
  const [plan, setPlan] = useState<PlanId>(initialPlan);
  const [cycle, setCycle] = useState<BillingCycle>(initialCycle);
  const [selectedStack, setSelectedStack] = useState<string[]>(['PostgreSQL', 'Stripe']);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    setPlan(initialPlan);
    setCycle(initialCycle);
  }, [initialPlan, initialCycle]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const toggleStack = (item: string) => {
    setSelectedStack((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]
    );
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};

    if (!fullName.trim()) {
      nextErrors.fullName = 'Full name is required.';
    }
    if (!workEmail.trim()) {
      nextErrors.workEmail = 'Work email is required.';
    } else if (!EMAIL_REGEX.test(workEmail.trim())) {
      nextErrors.workEmail = 'Enter a valid work email address.';
    }
    if (!company.trim()) {
      nextErrors.company = 'Company name is required.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setSubmitted(true);
  };

  const handleResetAndClose = () => {
    setSubmitted(false);
    setErrors({});
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleResetAndClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="trial-modal-title"
        className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b101d] p-6 sm:p-7 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="trial-modal-title"
              className="font-display text-xl font-bold text-slate-950 dark:text-white"
            >
              {submitted ? 'Trial Workspace Provisioned' : 'Start your 14-day free trial'}
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {submitted
                ? 'Your read-only telemetry proxy is ready to connect.'
                : 'Connect Postgres, Snowflake, or Stripe in under 5 minutes.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetAndClose}
            aria-label="Close trial signup modal"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {submitted ? (
          <div data-testid="trial-confirmation" className="mt-6 space-y-5">
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 flex items-start gap-3">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500 mt-0.5" aria-hidden="true" />
              <div className="text-sm">
                <p className="font-semibold text-slate-950 dark:text-white">
                  Welcome aboard, {fullName.trim()}
                </p>
                <p className="mt-1 text-slate-600 dark:text-slate-300">
                  We dispatched setup credentials for <span className="font-semibold">{company.trim()}</span> to{' '}
                  <span className="font-mono text-xs">{workEmail.trim()}</span>.
                </p>
              </div>
            </div>

            <dl className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 text-sm">
              <div className="flex items-center justify-between px-4 py-3">
                <dt className="text-slate-500 dark:text-slate-400">Selected Tier</dt>
                <dd className="font-semibold capitalize text-slate-950 dark:text-white">
                  {plan} ({cycle})
                </dd>
              </div>
              <div className="flex items-center justify-between px-4 py-3">
                <dt className="text-slate-500 dark:text-slate-400">Connectors Queued</dt>
                <dd className="font-mono text-xs text-emerald-600 dark:text-emerald-400">
                  {selectedStack.length > 0 ? selectedStack.join(', ') : 'Custom Setup'}
                </dd>
              </div>
            </dl>

            <button
              type="button"
              onClick={handleResetAndClose}
              className="flex min-h-11 w-full items-center justify-center rounded-xl bg-emerald-500 px-4 text-sm font-semibold text-slate-950 hover:bg-emerald-400 transition-colors cursor-pointer"
            >
              Return to Telemetry Dashboard
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="trial-full-name"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Full Name
                </label>
                <input
                  id="trial-full-name"
                  type="text"
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    if (errors.fullName) setErrors((p) => ({ ...p, fullName: '' }));
                  }}
                  placeholder="Jordan Rivera"
                  aria-invalid={Boolean(errors.fullName)}
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/90 px-3.5 text-sm text-slate-950 dark:text-white placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                />
                {errors.fullName && (
                  <p role="alert" className="mt-1 text-xs text-red-500">
                    {errors.fullName}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="trial-company"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Company
                </label>
                <input
                  id="trial-company"
                  type="text"
                  value={company}
                  onChange={(e) => {
                    setCompany(e.target.value);
                    if (errors.company) setErrors((p) => ({ ...p, company: '' }));
                  }}
                  placeholder="Acme Commerce"
                  aria-invalid={Boolean(errors.company)}
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/90 px-3.5 text-sm text-slate-950 dark:text-white placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                />
                {errors.company && (
                  <p role="alert" className="mt-1 text-xs text-red-500">
                    {errors.company}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="trial-work-email"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Work Email
              </label>
              <input
                id="trial-work-email"
                type="email"
                value={workEmail}
                onChange={(e) => {
                  setWorkEmail(e.target.value);
                  if (errors.workEmail) setErrors((p) => ({ ...p, workEmail: '' }));
                }}
                placeholder="jordan@acmecommerce.com"
                aria-invalid={Boolean(errors.workEmail)}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/90 px-3.5 text-sm text-slate-950 dark:text-white placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              />
              {errors.workEmail && (
                <p role="alert" className="mt-1 text-xs text-red-500">
                  {errors.workEmail}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="trial-plan-select"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Plan
                </label>
                <select
                  id="trial-plan-select"
                  value={plan}
                  onChange={(e) => setPlan(e.target.value as PlanId)}
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/90 px-3.5 text-sm text-slate-950 dark:text-white focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                >
                  <option value="starter">Starter ($29/mo)</option>
                  <option value="growth">Growth ($89/mo)</option>
                  <option value="enterprise">Enterprise (Custom)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="trial-cycle-select"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Billing Cadence
                </label>
                <select
                  id="trial-cycle-select"
                  value={cycle}
                  onChange={(e) => setCycle(e.target.value as BillingCycle)}
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/90 px-3.5 text-sm text-slate-950 dark:text-white focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                >
                  <option value="monthly">Monthly</option>
                  <option value="yearly">Yearly (20% off)</option>
                </select>
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Primary Data Stack
              </span>
              <div className="mt-2 flex flex-wrap gap-2">
                {DATA_STACK_OPTIONS.map((item) => {
                  const active = selectedStack.includes(item);
                  return (
                    <button
                      key={item}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleStack(item)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={handleResetAndClose}
                className="min-h-11 rounded-xl border border-slate-300 dark:border-slate-700 px-4 text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-11 rounded-xl bg-emerald-500 px-5 text-sm font-semibold text-slate-950 hover:bg-emerald-400 transition-colors cursor-pointer"
              >
                Create Free Trial Workspace
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
