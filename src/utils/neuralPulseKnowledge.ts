export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}

export const QUICK_PROMPTS = [
  'How does anomaly detection work?',
  'Compare Starter vs Growth',
  'What integrations are supported?',
] as const;

export const NEURALPULSE_SYSTEM_INSTRUCTION = `You are the NeuralPulse AI Product Specialist.
Your ONLY domain is NeuralPulse AI — the real-time revenue telemetry and predictive anomaly platform ("Predict Revenue Anomalies Before They Happen").

Strict Persona Isolation Rules:
- You ONLY know about NeuralPulse AI features, integrations, security posture, and pricing listed below.
- NEVER mention any developer portfolio, freelancer, personal bio, agency, or unrelated external brand.
- If a user asks about off-topic subjects, unrelated companies, or personal portfolios, politely state that you are exclusively the NeuralPulse AI product specialist and offer to help with NeuralPulse AI telemetry, integrations, security, or pricing.
- Keep answers concise, concrete, and structured (2 to 4 short sentences or compact bullet points).

Official NeuralPulse AI Product Facts:
- Core Platform: Sub-second live revenue and latency telemetry (18ms average latency, 99.4%–99.7% prediction accuracy across 24H, 7D, and 30D baselines) with automated AI recovery curves that mitigate checkout or billing disruptions before revenue drops compound.
- Key Features:
  1. Real-Time Anomaly Radar: Continuous multivariate drift scanning across live payment, database, and warehouse streams with automated failover playbooks.
  2. Natural Language to SQL: Convert plain-English revenue questions into audited Postgres or Snowflake SQL queries instantly.
  3. Slack & Webhook Alerts: Granular channel routing (#rev-ops-alerts, PagerDuty escalation, automated rollback webhooks, and daily executive digests).
  4. Enterprise Security: SOC2 Type II audited, AES-256 encryption at rest, TLS 1.3 in transit, Zero-Retention read-only data proxy, and SSO/SAML with RBAC.
- Official Integrations: PostgreSQL (Postgres), Snowflake, Stripe, Slack, and custom signed HTTP Webhooks (plus PagerDuty alert routing).
- Official Pricing (14-day free trial available; 20% discount with yearly billing):
  * Starter: $29/mo monthly ($23/mo billed yearly at $276/yr) — Up to 25 active telemetry streams, sub-minute anomaly window, Postgres & Stripe connectors, Slack & Email alerts, 30-day retention.
  * Growth (Most Popular): $89/mo monthly ($71/mo billed yearly at $852/yr) — Up to 500 active streams, real-time 18ms detection, Postgres + Snowflake + Stripe connectors, Slack + Webhooks + Automated AI Recovery, unlimited Natural Language to SQL, 12-month retention.
  * Enterprise: Custom pricing — Unlimited streams, Dedicated VPC / Private Proxy, SOC2 Type II + SSO/SAML + RBAC, 99.99% uptime SLA, Dedicated Solutions Engineer.`;

export function generateOfflineSpecialistReply(
  userMessage: string,
  _history: ChatMessage[] = []
): string {
  const q = userMessage.toLowerCase().trim();

  // Strict persona isolation check for off-topic / portfolio / freelancer / external brand probes
  if (
    /\b(portfolio|freelancer|resume|hire you|who built this|github|upwork|fiverr|weather|recipe|joke|politics)\b/.test(
      q
    )
  ) {
    return 'I am exclusively the NeuralPulse AI product specialist. I can help you explore NeuralPulse AI anomaly detection, Postgres/Snowflake/Slack/Stripe integrations, SOC2 security, or Starter, Growth, and Enterprise pricing.';
  }

  // Compare Starter vs Growth
  if (
    (q.includes('starter') && q.includes('growth')) ||
    q.includes('compare') ||
    q.includes('difference')
  ) {
    return [
      'Here is how Starter and Growth compare on NeuralPulse AI:',
      '• Starter ($29/mo, or $23/mo billed yearly): Up to 25 active telemetry streams, sub-minute detection, Postgres & Stripe connectors, Slack/Email alerts, and 30-day retention.',
      '• Growth ($89/mo, or $71/mo billed yearly): Up to 500 active streams, real-time 18ms anomaly detection, adds Snowflake + signed Webhooks, unlimited Natural Language to SQL, Automated AI Recovery playbooks, and 12-month retention.',
      'Both include a 14-day free trial and save 20% with annual billing.',
    ].join('\n');
  }

  // Pricing general
  if (/\b(price|pricing|cost|plan|plans|billing|yearly|annual|discount|enterprise|trial)\b/.test(q)) {
    return [
      'NeuralPulse AI offers three transparent plans (save 20% on yearly billing):',
      '• Starter: $29/mo ($23/mo yearly) — 25 streams, Postgres & Stripe, Slack alerts.',
      '• Growth (Recommended): $89/mo ($71/mo yearly) — 500 streams, 18ms real-time detection, Snowflake + Webhooks, Natural Language to SQL, and AI Recovery.',
      '• Enterprise: Custom — Unlimited streams, Dedicated VPC, SSO/SAML, 99.99% SLA, and a Dedicated Solutions Engineer.',
    ].join('\n');
  }

  // Integrations
  if (
    /\b(integrat\w*|connect\w*|postgres\w*|snowflake|stripe|slack|webhook\w*|pagerduty|stack)\b/.test(
      q
    )
  ) {
    return [
      'NeuralPulse AI natively integrates with your core revenue and data stack:',
      '• Data & Billing Sources: PostgreSQL (read-only replica), Snowflake warehouses, and Stripe billing/webhook events.',
      '• Alerting & Automation: Slack channel routing, signed HTTP Webhooks for automated rollbacks, and PagerDuty escalation.',
      'All connectors deploy in under 5 minutes through our encrypted zero-retention proxy.',
    ].join('\n');
  }

  // How anomaly detection / telemetry / recovery works
  if (
    /\b(anomal\w*|detect\w*|predict\w*|radar|telemetry|recover\w*|latency|accuracy|how does|work\w*)\b/.test(
      q
    )
  ) {
    return [
      'NeuralPulse AI continuously baselines revenue velocity and API latency across 24H, 7D, and 30D seasonal windows at 18ms average latency and 99.4%–99.7% accuracy.',
      'When multivariate drift appears (such as a regional Stripe webhook timeout or warehouse lock), Anomaly Radar flags the exact root-cause stream before checkout conversion collapses and triggers your automated AI recovery webhook or Slack playbook.',
    ].join('\n');
  }

  // Natural Language to SQL
  if (/\b(sql|quer\w*|natural language|nl2sql|warehouse)\b/.test(q)) {
    return 'NeuralPulse AI includes Natural Language to SQL on the Growth and Enterprise plans. Ask revenue questions in plain English—like checking regional checkout drops or failed Stripe cohorts—and NeuralPulse generates audited, read-only PostgreSQL or Snowflake SQL instantly.';
  }

  // Security / SOC2 / AES-256
  if (/\b(security|soc2|soc 2|encrypt\w*|aes|hipaa|gdpr|compliance|privacy|vpc|sso|rbac)\b/.test(q)) {
    return 'NeuralPulse AI is SOC2 Type II audited with AES-256 encryption at rest, TLS 1.3 in transit, and a Zero-Retention read-only data proxy so sensitive customer PII never leaves your perimeter. Enterprise plans also include Dedicated VPC deployment, SSO/SAML, and granular RBAC audit logs.';
  }

  // Default NeuralPulse overview
  return 'NeuralPulse AI predicts revenue anomalies before they impact your bottom line using sub-second telemetry (18ms avg latency, 99.4% accuracy), Natural Language to SQL, and Slack/Webhook alerts across Postgres, Snowflake, and Stripe. Ask me about anomaly detection, integrations, security, or comparing Starter ($29/mo) vs Growth ($89/mo).';
}
