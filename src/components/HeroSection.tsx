import { Activity, MessageSquare } from 'lucide-react';
import { TelemetryCanvas } from './TelemetryCanvas';

interface HeroSectionProps {
  theme: 'dark' | 'light';
  anomalyTriggerCount: number;
  onSimulateAnomaly: () => void;
  onOpenAssistant: (initialPrompt?: string) => void;
}

export function HeroSection({
  theme,
  anomalyTriggerCount,
  onSimulateAnomaly,
  onOpenAssistant,
}: HeroSectionProps) {
  return (
    <section
      id="telemetry"
      className="relative overflow-x-clip pt-12 pb-16 sm:pt-16 sm:pb-24 lg:pt-20 lg:pb-28"
    >
      {/* Subtle ambient background accents */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 obsidian-grid opacity-80"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 left-1/2 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-emerald-500/8 dark:bg-emerald-500/10 blur-3xl"
      />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Column: Editorial Value Proposition & CTAs */}
          <div className="lg:col-span-5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
              <span>Predictive Revenue Telemetry</span>
              <span aria-hidden="true" className="text-slate-400 dark:text-slate-600">
                ·
              </span>
              <span className="text-slate-600 dark:text-slate-400">
                18ms Detection Pipeline
              </span>
            </div>

            <h1 className="mt-4 text-balance font-display text-4xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-5xl lg:text-[3.35rem] lg:leading-[1.08]">
              Predict Revenue Anomalies Before They Happen
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-300 sm:text-lg">
              NeuralPulse AI watches Stripe, Postgres, and Snowflake streams in real time—catching
              checkout drops and webhook latency spikes early, then executing automated recovery
              curves before revenue leaks.
            </p>

            {/* Hero Primary & Secondary CTAs */}
            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={onSimulateAnomaly}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 whitespace-nowrap transition-all duration-150 hover:bg-emerald-400 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-50 dark:focus-visible:ring-offset-[#06080f] cursor-pointer"
              >
                <Activity className="h-4 w-4" aria-hidden="true" />
                Simulate Anomaly
              </button>

              <button
                type="button"
                onClick={() => onOpenAssistant()}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/85 dark:bg-slate-900/75 px-5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white whitespace-nowrap transition-all duration-150 hover:border-blue-500/60 hover:bg-slate-100 dark:hover:bg-slate-800/90 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 cursor-pointer"
              >
                <MessageSquare className="h-4 w-4 text-blue-500" aria-hidden="true" />
                Ask Gemini AI
              </button>
            </div>

            {/* Clean unboxed proof metadata line */}
            <div className="mt-8 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
              <span>Native connectors:</span>
              <span className="font-medium text-slate-700 dark:text-slate-300">PostgreSQL</span>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-slate-700 dark:text-slate-300">Snowflake</span>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-slate-700 dark:text-slate-300">Stripe</span>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-slate-700 dark:text-slate-300">Slack</span>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-slate-700 dark:text-slate-300">SOC2 Type II</span>
            </div>
          </div>

          {/* Right Column: Live Interactive Canvas Telemetry Engine */}
          <div className="lg:col-span-7">
            <TelemetryCanvas
              theme={theme}
              anomalyTriggerCount={anomalyTriggerCount}
              onSimulateAnomaly={onSimulateAnomaly}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
