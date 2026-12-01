import { useCallback, useEffect, useRef, useState } from 'react';
import { Activity, AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import {
  ANOMALY_TOTAL_MS,
  AnomalyPhase,
  TIMEFRAME_PRESETS,
  TelemetryPoint,
  TimeframeKey,
  findNearestPointIndex,
  formatCurrencyCompact,
  generateTelemetrySeries,
  getAnomalyState,
  interpolatePreset,
} from '../utils/telemetryEngine';

interface TelemetryCanvasProps {
  theme: 'dark' | 'light';
  anomalyTriggerCount: number;
  onSimulateAnomaly: () => void;
}

interface HoverReadout {
  point: TelemetryPoint;
  xPx: number;
  yPx: number;
  unitLabel: string;
}

const TIMEFRAMES: TimeframeKey[] = ['24H', '7D', '30D'];
const POINT_COUNT = 64;
const MORPH_DURATION_MS = 520;

export function TelemetryCanvas({
  theme,
  anomalyTriggerCount,
  onSimulateAnomaly,
}: TelemetryCanvasProps) {
  const [timeframe, setTimeframe] = useState<TimeframeKey>('24H');
  const [kpiDisplay, setKpiDisplay] = useState({
    activeStreams: TIMEFRAME_PRESETS['24H'].activeStreams,
    accuracy: TIMEFRAME_PRESETS['24H'].accuracy,
    latencyMs: TIMEFRAME_PRESETS['24H'].latencyMs,
  });
  const [anomalyPhase, setAnomalyPhase] = useState<AnomalyPhase>('nominal');
  const [statusCopy, setStatusCopy] = useState({
    headline: 'All revenue streams nominal',
    detail: 'Predictive baseline locked across Stripe, Postgres, and Snowflake.',
  });
  const [hoverReadout, setHoverReadout] = useState<HoverReadout | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Mutable animation state kept out of React render loop
  const themeRef = useRef(theme);
  const fromPresetRef = useRef(TIMEFRAME_PRESETS['24H']);
  const toPresetRef = useRef(TIMEFRAME_PRESETS['24H']);
  const morphStartRef = useRef<number>(0);
  const anomalyStartRef = useRef<number | null>(null);
  const hoverIndexRef = useRef<number | null>(null);
  const seriesRef = useRef<TelemetryPoint[]>([]);
  const plotBoundsRef = useRef({ left: 52, right: 16, top: 22, bottom: 30, width: 500, height: 220 });
  const lastUiSyncRef = useRef<number>(0);
  const lastTriggerRef = useRef<number>(anomalyTriggerCount);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  const handleSelectTimeframe = useCallback((nextKey: TimeframeKey) => {
    setTimeframe((current) => {
      if (current === nextKey) return current;
      const now = performance.now();
      const elapsed = now - morphStartRef.current;
      const progress = morphStartRef.current > 0 ? Math.min(1, elapsed / MORPH_DURATION_MS) : 1;
      fromPresetRef.current = interpolatePreset(fromPresetRef.current, toPresetRef.current, progress);
      toPresetRef.current = TIMEFRAME_PRESETS[nextKey];
      morphStartRef.current = now;
      return nextKey;
    });
  }, []);

  // Trigger anomaly when counter increments from Hero CTA or card button
  useEffect(() => {
    if (anomalyTriggerCount > lastTriggerRef.current) {
      lastTriggerRef.current = anomalyTriggerCount;
      anomalyStartRef.current = performance.now();
    }
  }, [anomalyTriggerCount]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let isVisible = true;
    let width = container.clientWidth || 640;
    let height = 340;
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const resizeCanvas = () => {
      width = Math.max(280, container.clientWidth);
      height = width < 480 ? 264 : 340;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resizeCanvas();
    const resizeObserver = new ResizeObserver(resizeCanvas);
    resizeObserver.observe(container);

    const drawFrame = (now: number) => {
      if (!isVisible) {
        rafId = 0;
        return;
      }

      const isDark = themeRef.current === 'dark';

      // Smooth timeframe morph
      const morphT =
        morphStartRef.current > 0
          ? Math.min(1, (now - morphStartRef.current) / MORPH_DURATION_MS)
          : 1;
      const currentPreset = interpolatePreset(fromPresetRef.current, toPresetRef.current, morphT);

      // Anomaly simulation timeline
      let anomalyElapsed: number | null = null;
      if (anomalyStartRef.current !== null) {
        anomalyElapsed = now - anomalyStartRef.current;
        if (anomalyElapsed >= ANOMALY_TOTAL_MS) {
          anomalyStartRef.current = null;
          anomalyElapsed = null;
        }
      }
      const anomaly = getAnomalyState(anomalyElapsed);

      const phaseSpeed = prefersReducedMotion ? 0.0003 : 0.00175;
      const phaseOffset = now * phaseSpeed;
      const series = generateTelemetrySeries(currentPreset, POINT_COUNT, phaseOffset, anomaly);
      seriesRef.current = series;

      // Clear canvas
      ctx.clearRect(0, 0, width, height);

      const padLeft = width < 440 ? 44 : 56;
      const padRight = 22;
      const padTop = 20;
      const padBottom = 30;
      const plotW = Math.max(100, width - padLeft - padRight);
      const plotH = Math.max(80, height - padTop - padBottom);
      plotBoundsRef.current = {
        left: padLeft,
        right: padRight,
        top: padTop,
        bottom: padBottom,
        width: plotW,
        height: plotH,
      };

      // Revenue Y bounds
      const minRev = currentPreset.revenueBase * 0.42;
      const maxRev = currentPreset.revenueBase * 1.48;
      const toX = (xNorm: number) => padLeft + xNorm * plotW;
      const toRevY = (rev: number) => {
        const t = (rev - minRev) / (maxRev - minRev);
        return padTop + plotH * (1 - Math.min(1, Math.max(0, t)));
      };
      const toLatencyY = (lat: number) => {
        const maxLat = 165;
        const t = Math.min(1, Math.max(0, lat / maxLat));
        return padTop + plotH - t * (plotH * 0.44);
      };

      // 1. Subtle horizontal gridlines + Y-axis labels
      const gridLines = 4;
      ctx.font = '500 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      for (let g = 0; g <= gridLines; g++) {
        const y = padTop + (plotH / gridLines) * g;
        ctx.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.11)' : 'rgba(15, 23, 42, 0.08)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(padLeft, y);
        ctx.lineTo(padLeft + plotW, y);
        ctx.stroke();

        const val = maxRev - ((maxRev - minRev) / gridLines) * g;
        ctx.fillStyle = isDark ? 'rgba(148, 163, 184, 0.72)' : 'rgba(71, 85, 105, 0.8)';
        ctx.fillText(formatCurrencyCompact(val), padLeft - 8, y);
      }

      // 2. X-axis labels (aligned inside bounds so first and last labels never clip)
      ctx.textBaseline = 'top';
      const labels = currentPreset.axisLabels;
      const stepLabels = width < 440 ? 2 : 1;
      for (let i = 0; i < labels.length; i += stepLabels) {
        const x = padLeft + (i / (labels.length - 1)) * plotW;
        ctx.textAlign = i === 0 ? 'left' : i === labels.length - 1 ? 'right' : 'center';
        ctx.fillStyle = isDark ? 'rgba(148, 163, 184, 0.68)' : 'rgba(71, 85, 105, 0.78)';
        ctx.fillText(labels[i], x, padTop + plotH + 10);
      }

      // 3. Predictive Confidence Corridor (±5.5% envelope around baseline)
      ctx.beginPath();
      series.forEach((pt, idx) => {
        const x = toX(pt.xNorm);
        const yUpper = toRevY(pt.baselineRevenue * 1.055);
        if (idx === 0) ctx.moveTo(x, yUpper);
        else ctx.lineTo(x, yUpper);
      });
      for (let i = series.length - 1; i >= 0; i--) {
        const pt = series[i];
        ctx.lineTo(toX(pt.xNorm), toRevY(pt.baselineRevenue * 0.945));
      }
      ctx.closePath();
      ctx.fillStyle = isDark ? 'rgba(59, 130, 246, 0.085)' : 'rgba(37, 99, 235, 0.065)';
      ctx.fill();

      // 4. Highlight Anomaly Spike (Red) & AI Recovery (Green) vertical windows when active
      if (anomaly.phase !== 'nominal') {
        const zoneStartX = toX(0.5);
        const zoneEndX = toX(0.74);
        const zoneGrad = ctx.createLinearGradient(0, padTop, 0, padTop + plotH);
        const alpha = anomaly.phase === 'spike' ? 0.28 * anomaly.severity : 0.14 * anomaly.severity;
        zoneGrad.addColorStop(0, `rgba(239, 68, 68, ${alpha})`);
        zoneGrad.addColorStop(1, 'rgba(239, 68, 68, 0.01)');
        ctx.fillStyle = zoneGrad;
        ctx.fillRect(zoneStartX, padTop, zoneEndX - zoneStartX, plotH);

        if (anomaly.phase === 'recovering') {
          const recStartX = toX(0.65);
          const recEndX = toX(0.65 + 0.35 * anomaly.recoveryProgress);
          const recGrad = ctx.createLinearGradient(0, padTop, 0, padTop + plotH);
          recGrad.addColorStop(0, 'rgba(16, 185, 129, 0.26)');
          recGrad.addColorStop(1, 'rgba(16, 185, 129, 0.02)');
          ctx.fillStyle = recGrad;
          ctx.fillRect(recStartX, padTop, Math.max(0, recEndX - recStartX), plotH);
        }
      }

      // 5. Predictive Baseline Dashed Curve (Electric Blue)
      ctx.save();
      ctx.setLineDash([4, 5]);
      ctx.strokeStyle = isDark ? 'rgba(59, 130, 246, 0.44)' : 'rgba(37, 99, 235, 0.38)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      series.forEach((pt, idx) => {
        const x = toX(pt.xNorm);
        const y = toRevY(pt.baselineRevenue);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.restore();

      // 6. Latency Secondary Waveform (Electric Blue)
      ctx.beginPath();
      series.forEach((pt, idx) => {
        const x = toX(pt.xNorm);
        const y = toLatencyY(pt.latencyMs);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle =
        anomaly.phase === 'spike'
          ? 'rgba(248, 113, 113, 0.85)'
          : isDark
          ? 'rgba(59, 130, 246, 0.72)'
          : 'rgba(37, 99, 235, 0.75)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // 7. Primary Revenue Waveform Area Fill
      ctx.beginPath();
      series.forEach((pt, idx) => {
        const x = toX(pt.xNorm);
        const y = toRevY(pt.revenue);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.lineTo(padLeft + plotW, padTop + plotH);
      ctx.lineTo(padLeft, padTop + plotH);
      ctx.closePath();

      const areaGrad = ctx.createLinearGradient(0, padTop, 0, padTop + plotH);
      if (anomaly.phase === 'spike') {
        areaGrad.addColorStop(0, isDark ? 'rgba(239, 68, 68, 0.22)' : 'rgba(239, 68, 68, 0.16)');
        areaGrad.addColorStop(1, 'rgba(16, 185, 129, 0.01)');
      } else {
        areaGrad.addColorStop(0, isDark ? 'rgba(16, 185, 129, 0.28)' : 'rgba(16, 185, 129, 0.18)');
        areaGrad.addColorStop(1, 'rgba(16, 185, 129, 0.01)');
      }
      ctx.fillStyle = areaGrad;
      ctx.fill();

      // 8. Primary Revenue Waveform Stroke (vivid red spike -> bright emerald green AI recovery)
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = 1; i < series.length; i++) {
        const prev = series[i - 1];
        const curr = series[i];
        ctx.beginPath();
        ctx.moveTo(toX(prev.xNorm), toRevY(prev.revenue));
        ctx.lineTo(toX(curr.xNorm), toRevY(curr.revenue));

        if (curr.anomalyIntensity > 0.22) {
          ctx.lineWidth = 3.2;
          ctx.strokeStyle = '#ef4444';
        } else if (curr.isRecoveryZone) {
          ctx.lineWidth = 3.2;
          ctx.strokeStyle = isDark ? '#34d399' : '#059669';
        } else {
          ctx.lineWidth = 2.6;
          ctx.strokeStyle = isDark ? '#10b981' : '#059669';
        }
        ctx.stroke();
      }

      // Live pulse node at latest point
      const lastPt = series[series.length - 1];
      const lastX = toX(lastPt.xNorm);
      const lastY = toRevY(lastPt.revenue);
      const nodeColor =
        anomaly.phase === 'spike'
          ? '#ef4444'
          : anomaly.phase === 'recovering'
          ? '#34d399'
          : '#10b981';

      ctx.beginPath();
      ctx.arc(lastX, lastY, 7 + Math.sin(now * 0.007) * 2.5, 0, Math.PI * 2);
      ctx.fillStyle =
        anomaly.phase === 'spike'
          ? 'rgba(239, 68, 68, 0.3)'
          : anomaly.phase === 'recovering'
          ? 'rgba(52, 211, 153, 0.34)'
          : 'rgba(16, 185, 129, 0.26)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(lastX, lastY, 4, 0, Math.PI * 2);
      ctx.fillStyle = nodeColor;
      ctx.fill();

      // 9. Hover Crosshair & Active Markers
      const hIdx = hoverIndexRef.current;
      let hoveredPoint: TelemetryPoint | null = null;
      let hoveredX = 0;
      let hoveredY = 0;
      if (hIdx !== null && series[hIdx]) {
        const pt = series[hIdx];
        hoveredPoint = pt;
        hoveredX = toX(pt.xNorm);
        hoveredY = toRevY(pt.revenue);
        const ly = toLatencyY(pt.latencyMs);

        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = isDark ? 'rgba(226, 232, 240, 0.35)' : 'rgba(15, 23, 42, 0.28)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(hoveredX, padTop);
        ctx.lineTo(hoveredX, padTop + plotH);
        ctx.stroke();
        ctx.restore();

        // Revenue marker
        ctx.beginPath();
        ctx.arc(hoveredX, hoveredY, 5, 0, Math.PI * 2);
        ctx.fillStyle = pt.anomalyIntensity > 0.25 ? '#ef4444' : '#10b981';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = isDark ? '#06080f' : '#ffffff';
        ctx.stroke();

        // Latency marker
        ctx.beginPath();
        ctx.arc(hoveredX, ly, 4, 0, Math.PI * 2);
        ctx.fillStyle = '#3b82f6';
        ctx.fill();
      }

      // Sync React KPI, status, and hover readout at ~10Hz max (never 60Hz!)
      if (now - lastUiSyncRef.current > 100) {
        lastUiSyncRef.current = now;
        const dynamicLatency = Math.round(
          currentPreset.latencyMs +
            (anomaly.phase === 'spike'
              ? 118 * anomaly.severity
              : anomaly.phase === 'recovering'
              ? 58 * anomaly.severity
              : 0)
        );
        const dynamicAccuracy = Number(
          (
            currentPreset.accuracy -
            (anomaly.phase === 'spike' ? 0.3 * anomaly.severity : 0)
          ).toFixed(1)
        );
        setKpiDisplay((prev) =>
          prev.activeStreams === currentPreset.activeStreams &&
          prev.accuracy === dynamicAccuracy &&
          prev.latencyMs === dynamicLatency
            ? prev
            : {
                activeStreams: currentPreset.activeStreams,
                accuracy: dynamicAccuracy,
                latencyMs: dynamicLatency,
              }
        );
        setAnomalyPhase((prev) => (prev === anomaly.phase ? prev : anomaly.phase));
        setStatusCopy((prev) =>
          prev.headline === anomaly.headline && prev.detail === anomaly.detail
            ? prev
            : { headline: anomaly.headline, detail: anomaly.detail }
        );
        if (hoveredPoint) {
          const ptSnapshot = hoveredPoint;
          setHoverReadout({
            point: ptSnapshot,
            xPx: hoveredX,
            yPx: hoveredY,
            unitLabel: currentPreset.unitLabel,
          });
        }
      }

      rafId = requestAnimationFrame(drawFrame);
    };

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        const nextVisible = Boolean(entry?.isIntersecting);
        if (nextVisible && !isVisible) {
          isVisible = true;
          if (!rafId) {
            rafId = requestAnimationFrame(drawFrame);
          }
        } else if (!nextVisible && isVisible) {
          isVisible = false;
          if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = 0;
          }
        }
      },
      { threshold: 0.02 }
    );
    intersectionObserver.observe(container);

    rafId = requestAnimationFrame(drawFrame);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
    };
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const { left, width: plotW } = plotBoundsRef.current;
    const idx = findNearestPointIndex(mouseX, left, plotW, seriesRef.current.length || POINT_COUNT);
    hoverIndexRef.current = idx;
    const pt = seriesRef.current[idx];
    if (pt) {
      setHoverReadout({
        point: pt,
        xPx: left + pt.xNorm * plotW,
        yPx: 42,
        unitLabel: toPresetRef.current.unitLabel,
      });
    }
  };

  const handlePointerLeave = () => {
    hoverIndexRef.current = null;
    setHoverReadout(null);
  };

  const statusTone =
    anomalyPhase === 'spike'
      ? 'text-red-500 dark:text-red-400'
      : anomalyPhase === 'recovering'
      ? 'text-emerald-500 dark:text-emerald-300'
      : 'text-emerald-600 dark:text-emerald-400';

  return (
    <div
      data-testid="telemetry-card"
      data-timeframe={timeframe}
      data-anomaly-phase={anomalyPhase}
      className="glass-surface rounded-2xl p-4 sm:p-6 shadow-2xl shadow-slate-950/10 dark:shadow-black/50 transition-colors duration-200"
    >
      {/* Top Toolbar: Live Stream Header + Timeframe Segmented Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200/80 dark:border-slate-800/80">
        <div className="flex items-center gap-2.5 min-w-0">
          {anomalyPhase === 'spike' ? (
            <AlertTriangle className="h-4 w-4 shrink-0 text-red-500" aria-hidden="true" />
          ) : anomalyPhase === 'recovering' ? (
            <Activity className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
          )}
          <span className="text-sm font-semibold text-slate-900 dark:text-white truncate font-display">
            Live Revenue &amp; Latency Telemetry
          </span>
          <span aria-hidden="true" className="hidden sm:inline text-slate-400 dark:text-slate-600">
            ·
          </span>
          <span className={`hidden sm:inline text-xs font-medium whitespace-nowrap ${statusTone}`}>
            {anomalyPhase === 'spike'
              ? 'Anomaly Spike'
              : anomalyPhase === 'recovering'
              ? 'AI Recovery Active'
              : 'Nominal'}
          </span>
        </div>

        <div
          role="tablist"
          aria-label="Telemetry timeframe"
          className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-950/80 p-1 border border-slate-200 dark:border-slate-800"
        >
          {TIMEFRAMES.map((tf) => {
            const active = timeframe === tf;
            return (
              <button
                key={tf}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleSelectTimeframe(tf)}
                className={`px-3 py-1.5 text-xs font-semibold font-mono-tabular rounded-md whitespace-nowrap transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                  active
                    ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {tf}
              </button>
            );
          })}
        </div>
      </div>

      {/* KPI Metrics Strip */}
      <div className="grid grid-cols-3 gap-3 sm:gap-5 py-4 border-b border-slate-200/80 dark:border-slate-800/80">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Active Streams</p>
          <p
            data-testid="kpi-streams"
            className="mt-1 text-lg sm:text-2xl font-semibold text-slate-950 dark:text-white font-mono-tabular tracking-tight"
          >
            {kpiDisplay.activeStreams.toLocaleString()}
          </p>
        </div>
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Accuracy</p>
          <p
            data-testid="kpi-accuracy"
            className="mt-1 text-lg sm:text-2xl font-semibold text-emerald-600 dark:text-emerald-400 font-mono-tabular tracking-tight"
          >
            {kpiDisplay.accuracy.toFixed(1)}%
          </p>
        </div>
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Latency</p>
          <p
            data-testid="kpi-latency"
            className={`mt-1 text-lg sm:text-2xl font-semibold font-mono-tabular tracking-tight transition-colors duration-150 ${
              anomalyPhase === 'spike'
                ? 'text-red-500 dark:text-red-400'
                : 'text-blue-600 dark:text-blue-400'
            }`}
          >
            {kpiDisplay.latencyMs}ms
          </p>
        </div>
      </div>

      {/* Interactive HTML5 Canvas 2D Surface */}
      <div ref={containerRef} className="relative mt-4 w-full select-none">
        <canvas
          ref={canvasRef}
          data-testid="telemetry-canvas"
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          aria-label="Interactive revenue and latency live telemetry waveform"
          className="block w-full cursor-crosshair rounded-lg"
        />

        {/* Hover Tooltip */}
        {hoverReadout && (
          <div
            role="status"
            style={{
              left: `${Math.min(
                Math.max(hoverReadout.xPx, 92),
                (containerRef.current?.clientWidth || 500) - 96
              )}px`,
            }}
            className="pointer-events-none absolute top-2 -translate-x-1/2 rounded-xl border border-slate-200 dark:border-slate-700/90 bg-white/95 dark:bg-slate-950/95 px-3 py-2 text-xs shadow-xl backdrop-blur-md z-10 w-44"
          >
            <p className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
              {hoverReadout.point.timeLabel}
            </p>
            <div className="mt-1.5 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">Revenue</span>
                <span className="font-mono-tabular font-semibold text-emerald-600 dark:text-emerald-400">
                  {formatCurrencyCompact(hoverReadout.point.revenue)}
                  {hoverReadout.unitLabel}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">P95 Latency</span>
                <span className="font-mono-tabular font-semibold text-blue-600 dark:text-blue-400">
                  {hoverReadout.point.latencyMs}ms
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200 dark:border-slate-800">
                <span className="text-slate-500 dark:text-slate-400">State</span>
                <span
                  className={`font-medium ${
                    hoverReadout.point.anomalyIntensity > 0.25
                      ? 'text-red-500'
                      : hoverReadout.point.isRecoveryZone
                      ? 'text-blue-500'
                      : 'text-emerald-500'
                  }`}
                >
                  {hoverReadout.point.anomalyIntensity > 0.25
                    ? 'Anomaly'
                    : hoverReadout.point.isRecoveryZone
                    ? 'AI Recovery'
                    : 'Nominal'}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Legend & Anomaly Event Footer */}
      <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-slate-200/80 dark:border-slate-800/80">
        <div className="min-w-0 flex-1">
          <p className={`text-xs font-semibold ${statusTone}`}>{statusCopy.headline}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            {statusCopy.detail}
          </p>
        </div>

        <div className="flex items-center gap-4 shrink-0">
          <div className="hidden sm:flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-xs bg-emerald-500" aria-hidden="true" />
              Revenue
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-xs bg-blue-500" aria-hidden="true" />
              Latency
            </span>
          </div>

          <button
            type="button"
            onClick={onSimulateAnomaly}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/35 bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-500/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
          >
            <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
            {anomalyPhase === 'nominal' ? 'Simulate Anomaly' : 'Replay Spike'}
          </button>
        </div>
      </div>
    </div>
  );
}
