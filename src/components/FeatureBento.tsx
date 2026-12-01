import { useState } from 'react';
import {
  BellRing,
  Check,
  Copy,
  Database,
  Lock,
  Radar,
  Send,
  ShieldCheck,
  Terminal,
} from 'lucide-react';

interface RadarNode {
  id: string;
  label: string;
  x: number;
  y: number;
  status: 'nominal' | 'watch' | 'mitigated';
  drift: string;
  latency: string;
  note: string;
}

const RADAR_NODES: RadarNode[] = [
  {
    id: 'stripe-eu',
    label: 'Stripe EU-West',
    x: 138,
    y: 66,
    status: 'watch',
    drift: '+3.8σ',
    latency: '42ms',
    note: 'Retry cadence elevated · failover standby armed',
  },
  {
    id: 'pg-read',
    label: 'Postgres Read-1',
    x: 74,
    y: 92,
    status: 'nominal',
    drift: '+0.4σ',
    latency: '14ms',
    note: 'Replication lag nominal across 16 shards',
  },
  {
    id: 'snowflake',
    label: 'Snowflake Billing',
    x: 150,
    y: 146,
    status: 'mitigated',
    drift: '-0.2σ',
    latency: '19ms',
    note: 'Warehouse auto-scaled after 04:12 UTC queue spike',
  },
  {
    id: 'checkout',
    label: 'Checkout API',
    x: 84,
    y: 144,
    status: 'nominal',
    drift: '+0.1σ',
    latency: '16ms',
    note: '99.98% authorization pass rate over 24h',
  },
];

interface SqlSample {
  id: string;
  prompt: string;
  engine: string;
  execMs: string;
  rows: string;
  sql: string;
}

const SQL_SAMPLES: SqlSample[] = [
  {
    id: 'checkout-drop',
    prompt: 'Checkout drop > 8% by region',
    engine: 'PostgreSQL',
    execMs: '19ms',
    rows: '3 regions flagged',
    sql: `SELECT region,
       ROUND((1 - curr_conv / base_conv) * 100, 2) AS drop_pct,
       SUM(lost_mrr_usd) AS impact_usd
FROM telemetry_checkout_15m
WHERE captured_at >= NOW() - INTERVAL '2 hours'
  AND (1 - curr_conv / base_conv) > 0.08
GROUP BY region
ORDER BY impact_usd DESC;`,
  },
  {
    id: 'stripe-cohorts',
    prompt: 'Top 5 failed Stripe cohorts',
    engine: 'Stripe + Postgres',
    execMs: '24ms',
    rows: '5 cohorts returned',
    sql: `SELECT plan_tier,
       decline_code,
       COUNT(*) AS failed_charges,
       SUM(amount_cents) / 100.0 AS at_risk_usd
FROM stripe_charge_events
WHERE status = 'failed'
  AND created_at >= NOW() - INTERVAL '24 hours'
GROUP BY plan_tier, decline_code
ORDER BY at_risk_usd DESC
LIMIT 5;`,
  },
  {
    id: 'snowflake-latency',
    prompt: 'Snowflake query latency outliers',
    engine: 'Snowflake',
    execMs: '31ms',
    rows: '4 warehouses analyzed',
    sql: `SELECT warehouse_name,
       PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY total_elapsed_time) AS p95_ms,
       COUNT_IF(queued_overload_time > 500) AS queued_queries
FROM snowflake.account_usage.query_history
WHERE start_time >= DATEADD('hour', -6, CURRENT_TIMESTAMP())
GROUP BY warehouse_name
HAVING p95_ms > 1800
ORDER BY p95_ms DESC;`,
  },
];

interface SecurityControl {
  id: string;
  title: string;
  metric: string;
  summary: string;
  spec: string;
}

const SECURITY_CONTROLS: SecurityControl[] = [
  {
    id: 'soc2',
    title: 'SOC2 Type II',
    metric: 'Audited Annually',
    summary: 'Independent third-party attestation across security, availability, and confidentiality.',
    spec: 'Continuous control monitoring · Unqualified AICPA Trust Services report',
  },
  {
    id: 'aes256',
    title: 'AES-256 Encryption',
    metric: 'At Rest · KMS',
    summary: 'All telemetry aggregates and alert policies encrypted with customer-managed rotation.',
    spec: 'Envelope encryption · Hardware-backed HSM key rotation every 90 days',
  },
  {
    id: 'tls13',
    title: 'TLS 1.3 & mTLS',
    metric: 'In Transit',
    summary: 'Strict forward-secrecy transport with mutual certificate pinning for private connectors.',
    spec: 'Zero downgrade ciphers · Signed HMAC-SHA256 webhook verification',
  },
  {
    id: 'zero-retention',
    title: 'Zero-Retention Proxy',
    metric: 'Read-Only Access',
    summary: 'Evaluates metric aggregates without storing raw customer PII or cardholder payloads.',
    spec: 'Scoped SQL read roles · Optional VPC Peering & PrivateLink on Enterprise',
  },
];

export function FeatureBento() {
  // Card 1: Radar state
  const [activeRadarId, setActiveRadarId] = useState<string>(RADAR_NODES[0].id);
  const [scanPulse, setScanPulse] = useState(false);

  // Card 2: NL2SQL state
  const [activeSqlId, setActiveSqlId] = useState<string>(SQL_SAMPLES[0].id);
  const [copiedSql, setCopiedSql] = useState(false);

  // Card 3: Slack & Webhook state
  const [slackEnabled, setSlackEnabled] = useState(true);
  const [webhookEnabled, setWebhookEnabled] = useState(true);
  const [pagerDutyEnabled, setPagerDutyEnabled] = useState(false);
  const [testAlertSentAt, setTestAlertSentAt] = useState<string | null>(null);

  // Card 4: Security state
  const [activeSecurityId, setActiveSecurityId] = useState<string>(SECURITY_CONTROLS[0].id);

  const activeNode = RADAR_NODES.find((n) => n.id === activeRadarId) ?? RADAR_NODES[0];
  const activeSql = SQL_SAMPLES.find((s) => s.id === activeSqlId) ?? SQL_SAMPLES[0];
  const activeSecurity =
    SECURITY_CONTROLS.find((c) => c.id === activeSecurityId) ?? SECURITY_CONTROLS[0];

  const handleRadarScan = () => {
    setScanPulse(true);
    const currentIdx = RADAR_NODES.findIndex((n) => n.id === activeRadarId);
    const nextNode = RADAR_NODES[(currentIdx + 1) % RADAR_NODES.length];
    setActiveRadarId(nextNode.id);
    window.setTimeout(() => setScanPulse(false), 650);
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(activeSql.sql);
    } catch {
      // Clipboard API may be restricted in headless contexts
    }
    setCopiedSql(true);
    window.setTimeout(() => setCopiedSql(false), 1800);
  };

  const handleSendTestAlert = () => {
    const now = new Date();
    const stamp = now.toISOString().slice(11, 19) + ' UTC';
    setTestAlertSentAt(stamp);
  };

  const activeChannels = [
    slackEnabled ? '#rev-ops-alerts' : null,
    webhookEnabled ? 'POST /hooks/rollback' : null,
    pagerDutyEnabled ? 'PagerDuty P1' : null,
  ].filter(Boolean) as string[];

  return (
    <section id="features" className="reveal-section py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            Core Capabilities · Interactive Engine
          </p>
          <h2 className="mt-3 text-balance font-display text-3xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-4xl">
            Built to catch silent revenue leaks before customers notice
          </h2>
          <p className="mt-4 text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            Every telemetry module connects directly to your existing billing and warehouse
            infrastructure with zero agent overhead.
          </p>
        </div>

        {/* Asymmetric 12-Column Bento Grid */}
        <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* CARD 1: Real-Time Anomaly Radar (7 cols) */}
          <article className="bento-card glass-surface lg:col-span-7 rounded-2xl p-6 transition-transform duration-200 hover:-translate-y-0.5 flex flex-col justify-between">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                  <Radar className="h-4 w-4" aria-hidden="true" />
                  <span className="text-xs font-semibold">01. Real-Time Anomaly Radar</span>
                </div>
                <h3 className="mt-2 font-display text-xl font-semibold text-slate-950 dark:text-white">
                  Continuous multivariate drift scanning
                </h3>
                <p className="mt-1.5 max-w-lg text-sm text-slate-600 dark:text-slate-300">
                  Inspect live deviation sigma across Stripe, Postgres, and Snowflake streams before
                  thresholds breach.
                </p>
              </div>
              <button
                type="button"
                onClick={handleRadarScan}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:border-emerald-500/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Radar className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                Cycle Stream
              </button>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-12 items-center">
              {/* Animated Pulse Radar Visual */}
              <div className="sm:col-span-6 flex items-center justify-center">
                <div className="relative h-52 w-52">
                  <svg
                    viewBox="0 0 220 220"
                    className="h-full w-full"
                    role="img"
                    aria-label="Live anomaly radar displaying four monitored revenue streams"
                  >
                    <defs>
                      <radialGradient id="radarSweepGrad" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stopColor="#10b981" stopOpacity="0.28" />
                        <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
                      </radialGradient>
                    </defs>

                    {/* Concentric calibrated rings */}
                    {[34, 64, 94].map((r) => (
                      <circle
                        key={r}
                        cx="110"
                        cy="110"
                        r={r}
                        fill="none"
                        className="stroke-slate-300/80 dark:stroke-slate-700/70"
                        strokeWidth="1"
                        strokeDasharray={r === 64 ? '3 4' : undefined}
                      />
                    ))}
                    {/* Crosshair axes */}
                    <line
                      x1="110"
                      y1="14"
                      x2="110"
                      y2="206"
                      className="stroke-slate-300/60 dark:stroke-slate-800"
                      strokeWidth="1"
                    />
                    <line
                      x1="14"
                      y1="110"
                      x2="206"
                      y2="110"
                      className="stroke-slate-300/60 dark:stroke-slate-800"
                      strokeWidth="1"
                    />

                    {/* Rotating radar sweep sector */}
                    <g
                      className="origin-center animate-[spin_5.5s_linear_infinite]"
                      style={{ transformOrigin: '110px 110px' }}
                    >
                      <path
                        d="M110 110 L110 16 A94 94 0 0 1 191 63 Z"
                        fill="url(#radarSweepGrad)"
                      />
                      <line
                        x1="110"
                        y1="110"
                        x2="110"
                        y2="16"
                        stroke="#10b981"
                        strokeWidth="1.5"
                        strokeOpacity="0.85"
                      />
                    </g>

                    {/* Scan pulse ring */}
                    {scanPulse && (
                      <circle
                        cx="110"
                        cy="110"
                        r="86"
                        fill="none"
                        stroke="#10b981"
                        strokeWidth="2"
                        strokeOpacity="0.55"
                      />
                    )}

                    {/* Monitored Stream Blips */}
                    {RADAR_NODES.map((node) => {
                      const selected = node.id === activeNode.id;
                      const fill =
                        node.status === 'watch'
                          ? '#ef4444'
                          : node.status === 'mitigated'
                          ? '#3b82f6'
                          : '#10b981';
                      return (
                        <g key={node.id}>
                          {selected && (
                            <circle
                              cx={node.x}
                              cy={node.y}
                              r="12"
                              fill={fill}
                              fillOpacity="0.2"
                              stroke={fill}
                              strokeWidth="1.2"
                            />
                          )}
                          <circle cx={node.x} cy={node.y} r={selected ? 5.5 : 4} fill={fill} />
                        </g>
                      );
                    })}
                  </svg>
                </div>
              </div>

              {/* Stream Selector & Live Inspection Readout */}
              <div className="sm:col-span-6 space-y-2.5">
                <div className="grid grid-cols-2 gap-2" role="group" aria-label="Monitored streams">
                  {RADAR_NODES.map((node) => {
                    const selected = node.id === activeNode.id;
                    return (
                      <button
                        key={node.id}
                        type="button"
                        onClick={() => setActiveRadarId(node.id)}
                        className={`rounded-lg border px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                          selected
                            ? 'border-emerald-500/70 bg-emerald-500/10 text-slate-950 dark:text-white font-semibold'
                            : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <div className="truncate">{node.label}</div>
                        <div className="mt-0.5 font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                          {node.drift} · {node.latency}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800/80">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {activeNode.label}
                    </span>
                    <span className="font-mono-tabular text-emerald-600 dark:text-emerald-400">
                      Drift {activeNode.drift} · {activeNode.latency}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {activeNode.note}
                  </p>
                </div>
              </div>
            </div>
          </article>

          {/* CARD 2: Natural Language to SQL (5 cols) */}
          <article className="bento-card glass-surface lg:col-span-5 rounded-2xl p-6 transition-transform duration-200 hover:-translate-y-0.5 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400">
                <Database className="h-4 w-4" aria-hidden="true" />
                <span className="text-xs font-semibold">02. Natural Language to SQL</span>
              </div>
              <h3 className="mt-2 font-display text-xl font-semibold text-slate-950 dark:text-white">
                Query anomalies in plain English
              </h3>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
                Select a sample prompt to inspect audited, read-only SQL generated for Postgres or
                Snowflake.
              </p>

              {/* Clickable Sample Queries */}
              <div className="mt-4 flex flex-wrap gap-2">
                {SQL_SAMPLES.map((sample) => {
                  const selected = sample.id === activeSql.id;
                  return (
                    <button
                      key={sample.id}
                      type="button"
                      onClick={() => {
                        setActiveSqlId(sample.id);
                        setCopiedSql(false);
                      }}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                        selected
                          ? 'border-blue-500/70 bg-blue-500/15 text-blue-700 dark:text-blue-300'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      {sample.prompt}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Instant Mock SQL Viewer */}
            <div className="mt-4 rounded-xl bg-slate-950 text-slate-100 border border-slate-800 overflow-hidden">
              <div className="flex items-center justify-between px-3.5 py-2 border-b border-slate-800 text-[11px] font-mono-tabular text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <Terminal className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  {activeSql.engine} · {activeSql.execMs}
                </span>
                <button
                  type="button"
                  onClick={handleCopySql}
                  className="inline-flex items-center gap-1 text-slate-300 hover:text-white transition-colors cursor-pointer"
                >
                  {copiedSql ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Copy SQL
                    </>
                  )}
                </button>
              </div>
              <pre
                data-testid="sql-preview"
                className="overflow-x-auto p-3.5 text-[11.5px] leading-relaxed font-mono text-emerald-300/95"
              >
                <code>{activeSql.sql}</code>
              </pre>
              <div className="px-3.5 py-2 border-t border-slate-800/90 text-[11px] font-mono-tabular text-slate-400 flex items-center justify-between">
                <span>Result preview</span>
                <span className="text-blue-400">{activeSql.rows}</span>
              </div>
            </div>
          </article>

          {/* CARD 3: Slack & Webhook Alerts (5 cols) */}
          <article className="bento-card glass-surface lg:col-span-5 rounded-2xl p-6 transition-transform duration-200 hover:-translate-y-0.5 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                <BellRing className="h-4 w-4" aria-hidden="true" />
                <span className="text-xs font-semibold">03. Slack &amp; Webhook Alerts</span>
              </div>
              <h3 className="mt-2 font-display text-xl font-semibold text-slate-950 dark:text-white">
                Route alerts and automated rollbacks
              </h3>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
                Toggle live routing destinations to preview your real-time incident payload.
              </p>

              {/* Interactive Toggle Controls */}
              <div className="mt-5 divide-y divide-slate-200/80 dark:divide-slate-800/80">
                {[
                  {
                    id: 'slack-toggle',
                    label: 'Slack · #rev-ops-alerts',
                    desc: 'Rich anomaly card with SQL root cause',
                    checked: slackEnabled,
                    toggle: () => setSlackEnabled((v) => !v),
                  },
                  {
                    id: 'webhook-toggle',
                    label: 'Auto-Rollback Webhook',
                    desc: 'Signed POST to failover endpoint',
                    checked: webhookEnabled,
                    toggle: () => setWebhookEnabled((v) => !v),
                  },
                  {
                    id: 'pagerduty-toggle',
                    label: 'PagerDuty P1 Escalation',
                    desc: 'Pages on-call if drift exceeds 3 min',
                    checked: pagerDutyEnabled,
                    toggle: () => setPagerDutyEnabled((v) => !v),
                  },
                ].map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-white">
                        {item.label}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{item.desc}</p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={item.checked}
                      aria-label={item.label}
                      onClick={item.toggle}
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                        item.checked
                          ? 'bg-emerald-500'
                          : 'bg-slate-300 dark:bg-slate-700'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform duration-150 ${
                          item.checked ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Live Alert Dispatch Preview */}
            <div className="mt-4 pt-4 border-t border-slate-200/80 dark:border-slate-800/80">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  Active routes ({activeChannels.length})
                </span>
                <button
                  type="button"
                  onClick={handleSendTestAlert}
                  disabled={activeChannels.length === 0}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline disabled:opacity-40 cursor-pointer"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  Send Test Alert
                </button>
              </div>
              <p
                data-testid="alert-route-preview"
                className="mt-1.5 font-mono-tabular text-xs text-slate-600 dark:text-slate-400"
              >
                {activeChannels.length > 0
                  ? `Dispatching to: ${activeChannels.join(' · ')}`
                  : 'All alert routes paused — enable at least one destination.'}
              </p>
              {testAlertSentAt && activeChannels.length > 0 && (
                <p className="mt-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                  Test payload delivered at {testAlertSentAt}
                </p>
              )}
            </div>
          </article>

          {/* CARD 4: SOC2 / AES-256 Security (7 cols) */}
          <article className="bento-card glass-surface lg:col-span-7 rounded-2xl p-6 transition-transform duration-200 hover:-translate-y-0.5 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span className="text-xs font-semibold">04. Enterprise Security &amp; Compliance</span>
              </div>
              <h3 className="mt-2 font-display text-xl font-semibold text-slate-950 dark:text-white">
                SOC2 Type II audited with AES-256 encryption
              </h3>
              <p className="mt-1.5 max-w-xl text-sm text-slate-600 dark:text-slate-300">
                Built for regulated fintech and SaaS infrastructure. Inspect each verified security
                control below.
              </p>

              <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {SECURITY_CONTROLS.map((control) => {
                  const selected = control.id === activeSecurity.id;
                  return (
                    <button
                      key={control.id}
                      type="button"
                      onClick={() => setActiveSecurityId(control.id)}
                      className={`rounded-xl border p-4 text-left transition-all duration-150 cursor-pointer ${
                        selected
                          ? 'border-blue-500/70 bg-blue-500/10'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 text-sm font-semibold text-slate-950 dark:text-white font-display">
                          <Lock className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                          {control.title}
                        </span>
                        <span className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                          {control.metric}
                        </span>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                        {control.summary}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-slate-200/80 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-900 dark:text-white">
                Selected Control · {activeSecurity.title}
              </span>
              <span className="font-mono-tabular text-slate-600 dark:text-slate-300">
                {activeSecurity.spec}
              </span>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
