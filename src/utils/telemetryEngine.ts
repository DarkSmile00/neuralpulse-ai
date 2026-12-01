export type TimeframeKey = '24H' | '7D' | '30D';
export type AnomalyPhase = 'nominal' | 'spike' | 'recovering';

export interface TimeframePreset {
  key: TimeframeKey;
  activeStreams: number;
  accuracy: number;
  latencyMs: number;
  unitLabel: string;
  revenueBase: number;
  revenueAmp: number;
  freqA: number;
  freqB: number;
  axisLabels: string[];
}

export interface AnomalyState {
  phase: AnomalyPhase;
  severity: number; // 0..1 peak spike intensity
  recoveryProgress: number; // 0..1 progress of AI recovery curve
  headline: string;
  detail: string;
}

export interface TelemetryPoint {
  index: number;
  xNorm: number; // 0..1
  timeLabel: string;
  revenue: number;
  baselineRevenue: number;
  latencyMs: number;
  anomalyIntensity: number; // 0..1 localized spike highlight
  isRecoveryZone: boolean;
}

export const ANOMALY_SPIKE_MS = 2200;
export const ANOMALY_TOTAL_MS = 6600;

export const TIMEFRAME_PRESETS: Record<TimeframeKey, TimeframePreset> = {
  '24H': {
    key: '24H',
    activeStreams: 1248,
    accuracy: 99.4,
    latencyMs: 18,
    unitLabel: '/min',
    revenueBase: 14800,
    revenueAmp: 3450,
    freqA: 0.24,
    freqB: 0.56,
    axisLabels: ['00:00', '04:00', '08:00', '12:00', '16:00', '20:00', 'Now'],
  },
  '7D': {
    key: '7D',
    activeStreams: 1412,
    accuracy: 99.6,
    latencyMs: 16,
    unitLabel: '/hr',
    revenueBase: 88400,
    revenueAmp: 17800,
    freqA: 0.19,
    freqB: 0.44,
    axisLabels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  },
  '30D': {
    key: '30D',
    activeStreams: 1894,
    accuracy: 99.7,
    latencyMs: 14,
    unitLabel: '/day',
    revenueBase: 426000,
    revenueAmp: 69000,
    freqA: 0.15,
    freqB: 0.33,
    axisLabels: ['Day 1', 'Day 6', 'Day 11', 'Day 16', 'Day 21', 'Day 26', 'Day 30'],
  },
};

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

export function easeOutCubic(t: number): number {
  const c = clamp(t, 0, 1);
  return 1 - Math.pow(1 - c, 3);
}

export function interpolatePreset(
  from: TimeframePreset,
  to: TimeframePreset,
  t: number
): TimeframePreset {
  const eased = easeOutCubic(t);
  return {
    key: to.key,
    activeStreams: Math.round(lerp(from.activeStreams, to.activeStreams, eased)),
    accuracy: Number(lerp(from.accuracy, to.accuracy, eased).toFixed(1)),
    latencyMs: Math.round(lerp(from.latencyMs, to.latencyMs, eased)),
    unitLabel: to.unitLabel,
    revenueBase: lerp(from.revenueBase, to.revenueBase, eased),
    revenueAmp: lerp(from.revenueAmp, to.revenueAmp, eased),
    freqA: lerp(from.freqA, to.freqA, eased),
    freqB: lerp(from.freqB, to.freqB, eased),
    axisLabels: to.axisLabels,
  };
}

export function getAnomalyState(elapsedMs: number | null): AnomalyState {
  if (elapsedMs === null || elapsedMs < 0 || elapsedMs >= ANOMALY_TOTAL_MS) {
    return {
      phase: 'nominal',
      severity: 0,
      recoveryProgress: 0,
      headline: 'All revenue streams nominal',
      detail: 'Predictive baseline locked across Stripe, Postgres, and Snowflake.',
    };
  }

  if (elapsedMs < ANOMALY_SPIKE_MS) {
    const spikeT = elapsedMs / ANOMALY_SPIKE_MS;
    const severity =
      spikeT < 0.32 ? easeOutCubic(spikeT / 0.32) : 1 - (spikeT - 0.32) * 0.1;
    return {
      phase: 'spike',
      severity: clamp(severity, 0, 1),
      recoveryProgress: 0,
      headline: 'Anomaly detected · EU-West Stripe Webhook Spike',
      detail: 'Checkout conversion drift -24.2% · P95 latency surging. Triggering failover playbook.',
    };
  }

  const recoveryT = (elapsedMs - ANOMALY_SPIKE_MS) / (ANOMALY_TOTAL_MS - ANOMALY_SPIKE_MS);
  const easedRecovery = easeOutCubic(recoveryT);
  const severity = clamp(1 - easedRecovery, 0, 1);

  return {
    phase: 'recovering',
    severity,
    recoveryProgress: easedRecovery,
    headline: `AI Recovery active · ${Math.round(easedRecovery * 100)}% stabilized`,
    detail: 'Rerouting payment retries & throttling runaway warehouse queries automatically.',
  };
}

export function formatPointTimestamp(presetKey: TimeframeKey, xNorm: number): string {
  const n = clamp(xNorm, 0, 1);
  if (presetKey === '24H') {
    const totalMinutes = Math.round(n * 24 * 60);
    const hours = Math.floor(totalMinutes / 60) % 24;
    const mins = totalMinutes % 60;
    return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')} UTC`;
  }
  if (presetKey === '7D') {
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const totalHours = n * 6.99 * 24;
    const dayIdx = Math.min(6, Math.floor(totalHours / 24));
    const hour = Math.floor(totalHours % 24);
    return `${days[dayIdx]} ${String(hour).padStart(2, '0')}:00`;
  }
  const day = Math.max(1, Math.min(30, Math.round(1 + n * 29)));
  return `Day ${day} · 12:00`;
}

export function generateTelemetrySeries(
  preset: TimeframePreset,
  pointCount: number,
  phaseOffset: number,
  anomaly: AnomalyState
): TelemetryPoint[] {
  const count = Math.max(8, pointCount);
  const points: TelemetryPoint[] = [];

  const spikeCenter = 0.62;
  const spikeWidth = 0.085;

  for (let i = 0; i < count; i++) {
    const xNorm = i / (count - 1);
    const wave =
      Math.sin(i * preset.freqA + phaseOffset) * 0.58 +
      Math.cos(i * preset.freqB - phaseOffset * 0.72) * 0.31 +
      Math.sin(i * (preset.freqA * 0.48) + phaseOffset * 0.4) * 0.21;

    const trendBoost = (xNorm - 0.5) * 0.16 * preset.revenueBase;
    const baselineRevenue = preset.revenueBase + trendBoost + wave * preset.revenueAmp;

    const distFromSpike = (xNorm - spikeCenter) / spikeWidth;
    const gaussianSpike = Math.exp(-0.5 * distFromSpike * distFromSpike);

    let anomalyIntensity = 0;
    let isRecoveryZone = false;
    let revenue = baselineRevenue;
    let latencyMs = preset.latencyMs + Math.abs(wave) * 5.2 + Math.sin(i * 0.75 + phaseOffset) * 1.8;

    if (anomaly.phase === 'spike') {
      anomalyIntensity = gaussianSpike * anomaly.severity;
      revenue = baselineRevenue * (1 - 0.36 * anomalyIntensity);
      latencyMs += 132 * anomalyIntensity;
    } else if (anomaly.phase === 'recovering') {
      const lingeringSpike = gaussianSpike * Math.max(0.24, anomaly.severity * 0.88);
      const recoveryRightDist = xNorm - spikeCenter;
      const inRecoveryTail = recoveryRightDist > 0.025;

      if (inRecoveryTail) {
        isRecoveryZone = true;
        const tailFactor = clamp(recoveryRightDist / 0.34, 0, 1);
        const recoveredDelta =
          (1 - anomaly.recoveryProgress) * 0.24 * (1 - tailFactor) -
          anomaly.recoveryProgress * 0.065 * Math.sin(tailFactor * Math.PI);
        revenue = baselineRevenue * (1 - recoveredDelta);
        latencyMs += 68 * (1 - anomaly.recoveryProgress) * (1 - tailFactor * 0.75);
      } else {
        anomalyIntensity = lingeringSpike;
        revenue = baselineRevenue * (1 - 0.3 * lingeringSpike);
        latencyMs += 110 * lingeringSpike;
      }
    }

    points.push({
      index: i,
      xNorm,
      timeLabel: formatPointTimestamp(preset.key, xNorm),
      revenue: Math.max(0, Math.round(revenue)),
      baselineRevenue: Math.max(0, Math.round(baselineRevenue)),
      latencyMs: Number(Math.max(4, latencyMs).toFixed(1)),
      anomalyIntensity: clamp(anomalyIntensity, 0, 1),
      isRecoveryZone,
    });
  }

  return points;
}

export function findNearestPointIndex(
  mouseX: number,
  plotLeft: number,
  plotWidth: number,
  pointCount: number
): number {
  if (pointCount <= 1 || plotWidth <= 0) return 0;
  const ratio = clamp((mouseX - plotLeft) / plotWidth, 0, 1);
  return Math.round(ratio * (pointCount - 1));
}

export function formatCurrencyCompact(value: number): string {
  if (value >= 1_000_000) {
    return `$${(value / 1_000_000).toFixed(2)}M`;
  }
  if (value >= 1_000) {
    return `$${(value / 1_000).toFixed(1)}k`;
  }
  return `$${Math.round(value)}`;
}
