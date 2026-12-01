import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ANOMALY_SPIKE_MS,
  ANOMALY_TOTAL_MS,
  TIMEFRAME_PRESETS,
  findNearestPointIndex,
  formatCurrencyCompact,
  generateTelemetrySeries,
  getAnomalyState,
  interpolatePreset,
} from './telemetryEngine';

test('timeframe presets contain exact required baseline KPI values', () => {
  assert.equal(TIMEFRAME_PRESETS['24H'].accuracy, 99.4);
  assert.equal(TIMEFRAME_PRESETS['24H'].latencyMs, 18);
  assert.equal(TIMEFRAME_PRESETS['24H'].activeStreams, 1248);
  assert.ok(TIMEFRAME_PRESETS['30D'].activeStreams > TIMEFRAME_PRESETS['7D'].activeStreams);
});

test('interpolatePreset smoothly transitions between 24H and 30D presets', () => {
  const start = interpolatePreset(TIMEFRAME_PRESETS['24H'], TIMEFRAME_PRESETS['30D'], 0);
  const mid = interpolatePreset(TIMEFRAME_PRESETS['24H'], TIMEFRAME_PRESETS['30D'], 0.5);
  const end = interpolatePreset(TIMEFRAME_PRESETS['24H'], TIMEFRAME_PRESETS['30D'], 1);

  assert.equal(start.activeStreams, TIMEFRAME_PRESETS['24H'].activeStreams);
  assert.equal(end.activeStreams, TIMEFRAME_PRESETS['30D'].activeStreams);
  assert.ok(mid.activeStreams > start.activeStreams && mid.activeStreams < end.activeStreams);
});

test('getAnomalyState transitions from nominal -> spike -> recovering -> nominal', () => {
  const nominal = getAnomalyState(null);
  assert.equal(nominal.phase, 'nominal');
  assert.equal(nominal.severity, 0);

  const spike = getAnomalyState(ANOMALY_SPIKE_MS * 0.5);
  assert.equal(spike.phase, 'spike');
  assert.ok(spike.severity > 0.7);

  const recovering = getAnomalyState(ANOMALY_SPIKE_MS + 1500);
  assert.equal(recovering.phase, 'recovering');
  assert.ok(recovering.recoveryProgress > 0 && recovering.recoveryProgress < 1);

  const done = getAnomalyState(ANOMALY_TOTAL_MS + 100);
  assert.equal(done.phase, 'nominal');
});

test('generateTelemetrySeries produces dip & latency spike during anomaly and recovery tail afterward', () => {
  const preset = TIMEFRAME_PRESETS['24H'];
  const nominalSeries = generateTelemetrySeries(preset, 60, 0, getAnomalyState(null));
  const spikeSeries = generateTelemetrySeries(preset, 60, 0, getAnomalyState(1000));
  const recoverySeries = generateTelemetrySeries(
    preset,
    60,
    0,
    getAnomalyState(ANOMALY_SPIKE_MS + 2200)
  );

  assert.equal(nominalSeries.length, 60);
  const spikeIndex = Math.round(0.66 * 59);
  assert.ok(
    spikeSeries[spikeIndex].revenue < nominalSeries[spikeIndex].revenue,
    'Revenue should drop during anomaly spike'
  );
  assert.ok(
    spikeSeries[spikeIndex].latencyMs > nominalSeries[spikeIndex].latencyMs + 50,
    'Latency should surge during anomaly spike'
  );
  assert.ok(
    recoverySeries.some((pt) => pt.isRecoveryZone),
    'Recovery phase must mark recovery zone points'
  );
});

test('findNearestPointIndex clamps and maps canvas pointer X accurately', () => {
  assert.equal(findNearestPointIndex(0, 40, 400, 50), 0);
  assert.equal(findNearestPointIndex(240, 40, 400, 51), 25);
  assert.equal(findNearestPointIndex(999, 40, 400, 50), 49);
});

test('formatCurrencyCompact formats revenue scales cleanly', () => {
  assert.equal(formatCurrencyCompact(14800), '$14.8k');
  assert.equal(formatCurrencyCompact(1250000), '$1.25M');
});
