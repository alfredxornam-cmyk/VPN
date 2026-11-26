import React, { useMemo, useRef, useState } from 'react';
import {
  Download,
  Pause,
  Play,
  SlidersHorizontal,
} from 'lucide-react';
import { HACKER_THEMES } from '../data/networkBaseline';
import {
  GraphConfig,
  GraphMode,
  GridDensity,
  HackerThemeId,
  PacketSample,
} from '../types/security';

interface PacketGraphProps {
  samples: PacketSample[];
  config: GraphConfig;
  onChangeConfig: (patch: Partial<GraphConfig>) => void;
  tunnelEncrypted: boolean;
}

const CHART_WIDTH = 920;
const CHART_HEIGHT = 300;
const PAD_LEFT = 48;
const PAD_RIGHT = 20;
const PAD_TOP = 20;
const PAD_BOTTOM = 30;

function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cx = ((p0.x + p1.x) / 2).toFixed(1);
    d += ` C ${cx} ${p0.y.toFixed(1)}, ${cx} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
}

function buildLinearPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  return points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
}

export const PacketGraph: React.FC<PacketGraphProps> = ({
  samples,
  config,
  onChangeConfig,
  tunnelEncrypted,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [showInspector, setShowInspector] = useState(true);

  const theme = HACKER_THEMES[config.themeId];
  const innerWidth = CHART_WIDTH - PAD_LEFT - PAD_RIGHT;
  const innerHeight = CHART_HEIGHT - PAD_TOP - PAD_BOTTOM;

  const maxThroughput = useMemo(() => {
    const peak = samples.reduce((m, s) => Math.max(m, s.inboundKbps), 800);
    return Math.ceil(peak / 250) * 250;
  }, [samples]);

  const throughputPoints = useMemo(() => {
    if (samples.length === 0) return [];
    const step = samples.length > 1 ? innerWidth / (samples.length - 1) : innerWidth;
    return samples.map((s, i) => ({
      x: PAD_LEFT + i * step,
      y: PAD_TOP + innerHeight - (s.inboundKbps / maxThroughput) * innerHeight,
      sample: s,
    }));
  }, [samples, innerWidth, innerHeight, maxThroughput]);

  const anomalyPoints = useMemo(() => {
    if (samples.length === 0) return [];
    const step = samples.length > 1 ? innerWidth / (samples.length - 1) : innerWidth;
    return samples.map((s, i) => ({
      x: PAD_LEFT + i * step,
      y: PAD_TOP + innerHeight - (s.anomalyScore / 100) * innerHeight,
      sample: s,
    }));
  }, [samples, innerWidth, innerHeight]);

  const thresholdY = PAD_TOP + innerHeight - (config.alertThreshold / 100) * innerHeight;

  const throughputPath = config.smooth
    ? buildSmoothPath(throughputPoints)
    : buildLinearPath(throughputPoints);

  const anomalyPath = config.smooth
    ? buildSmoothPath(anomalyPoints)
    : buildLinearPath(anomalyPoints);

  const areaPath = useMemo(() => {
    if (throughputPoints.length === 0) return '';
    const first = throughputPoints[0];
    const last = throughputPoints[throughputPoints.length - 1];
    const bottomY = PAD_TOP + innerHeight;
    return `${throughputPath} L ${last.x.toFixed(1)} ${bottomY} L ${first.x.toFixed(1)} ${bottomY} Z`;
  }, [throughputPath, throughputPoints, innerHeight]);

  const radarData = useMemo(() => {
    const protocols: PacketSample['protocol'][] = [
      'WireGuard',
      'TLSv1.3',
      'DoH',
      'ARP',
      'ICMP',
      'Raw-802.11',
    ];
    return protocols.map((proto, idx) => {
      const matching = samples.filter((s) => s.protocol === proto);
      const count = matching.length;
      const avgAnomaly =
        count > 0
          ? matching.reduce((acc, s) => acc + s.anomalyScore, 0) / count
          : 10;
      const angle = (Math.PI * 2 * idx) / protocols.length - Math.PI / 2;
      return { proto, count, avgAnomaly, angle };
    });
  }, [samples]);

  const hoveredSample =
    hoveredIdx !== null && samples[hoveredIdx] ? samples[hoveredIdx] : null;

  const exportSvg = () => {
    if (!svgRef.current) return;
    const serializer = new XMLSerializer();
    const svgString = serializer.serializeToString(svgRef.current);
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sentinelnet-packet-graph-${Date.now()}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(samples, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sentinelnet-telemetry-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const gridRows = config.gridDensity === 'dense' ? 6 : config.gridDensity === 'minimal' ? 3 : 0;
  const gridCols = config.gridDensity === 'dense' ? 12 : config.gridDensity === 'minimal' ? 6 : 0;

  return (
    <section className="border border-zinc-800 bg-[#0D1211] rounded-lg">
      {/* Header & Primary Mode Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-zinc-800">
        <div>
          <h2 className="text-sm font-semibold text-zinc-100">
            Packet Inspection & Intrusion Telemetry
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5 tabular-nums">
            Tunnel: {tunnelEncrypted ? 'ChaCha20-Poly1305 Active' : 'Unencrypted Local Interface'}
            <span className="mx-1.5 text-zinc-600" aria-hidden="true">·</span>
            Sample Rate: {config.refreshMs} ms
            <span className="mx-1.5 text-zinc-600" aria-hidden="true">·</span>
            Alert Threshold: {config.alertThreshold}%
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Graph Mode Segmented Control */}
          <div className="flex items-center bg-[#080B0A] border border-zinc-800 rounded-md p-0.5">
            {(
              [
                ['waveform', 'Waveform'],
                ['spectrum', 'Spectrum'],
                ['scatter', 'Matrix'],
                ['radar', 'Radar'],
              ] as Array<[GraphMode, string]>
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => onChangeConfig({ mode })}
                className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  config.mode === mode
                    ? 'bg-zinc-800 text-zinc-100'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onChangeConfig({ paused: !config.paused })}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {config.paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            {config.paused ? 'Resume' : 'Pause'}
          </button>

          <button
            type="button"
            onClick={() => setShowInspector((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showInspector
                ? 'border-zinc-600 bg-zinc-800 text-zinc-100'
                : 'border-zinc-800 bg-[#080B0A] text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Customize
          </button>

          <button
            type="button"
            onClick={exportSvg}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-zinc-800 bg-[#080B0A] hover:bg-zinc-900 text-zinc-300 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Download current chart as SVG"
          >
            <Download className="w-3.5 h-3.5" />
            SVG
          </button>

          <button
            type="button"
            onClick={exportJson}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-zinc-800 bg-[#080B0A] hover:bg-zinc-900 text-zinc-300 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Export captured packet telemetry as JSON"
          >
            <Download className="w-3.5 h-3.5" />
            JSON
          </button>
        </div>
      </div>

      {/* Visual Customizer Strip */}
      {showInspector && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 px-4 py-3 bg-[#090D0C] border-b border-zinc-800 text-xs">
          {/* Theme Picker */}
          <div className="space-y-1.5">
            <span className="block text-zinc-400 font-medium">Palette</span>
            <div className="flex items-center gap-1.5">
              {(Object.keys(HACKER_THEMES) as HackerThemeId[]).map((tid) => {
                const t = HACKER_THEMES[tid];
                const active = config.themeId === tid;
                return (
                  <button
                    key={tid}
                    type="button"
                    onClick={() => onChangeConfig({ themeId: tid })}
                    className={`px-2 py-1 rounded border text-xs transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'border-zinc-300 bg-zinc-800 text-white'
                        : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <span
                      className="inline-block w-2 h-2 rounded-xs mr-1.5 align-middle"
                      style={{ backgroundColor: t.primary }}
                    />
                    {tid.charAt(0).toUpperCase() + tid.slice(1)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Refresh Cadence */}
          <div className="space-y-1.5">
            <span className="block text-zinc-400 font-medium">Polling Interval</span>
            <div className="flex items-center gap-1">
              {([100, 250, 500, 1000] as const).map((ms) => (
                <button
                  key={ms}
                  type="button"
                  onClick={() => onChangeConfig({ refreshMs: ms })}
                  className={`px-2 py-1 rounded border font-mono tabular-nums transition-colors cursor-pointer ${
                    config.refreshMs === ms
                      ? 'border-zinc-500 bg-zinc-800 text-zinc-100'
                      : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {ms}ms
                </button>
              ))}
            </div>
          </div>

          {/* Grid Density */}
          <div className="space-y-1.5">
            <span className="block text-zinc-400 font-medium">Grid Overlay</span>
            <div className="flex items-center gap-1">
              {(['dense', 'minimal', 'off'] as GridDensity[]).map((gd) => (
                <button
                  key={gd}
                  type="button"
                  onClick={() => onChangeConfig({ gridDensity: gd })}
                  className={`px-2.5 py-1 rounded border capitalize transition-colors cursor-pointer ${
                    config.gridDensity === gd
                      ? 'border-zinc-500 bg-zinc-800 text-zinc-100'
                      : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {gd}
                </button>
              ))}
            </div>
          </div>

          {/* Geometry Toggles */}
          <div className="space-y-1.5">
            <span className="block text-zinc-400 font-medium">Curve & Fill</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onChangeConfig({ smooth: !config.smooth })}
                className={`px-2 py-1 rounded border transition-colors cursor-pointer ${
                  config.smooth
                    ? 'border-zinc-500 bg-zinc-800 text-zinc-100'
                    : 'border-zinc-800 bg-zinc-950 text-zinc-400'
                }`}
              >
                {config.smooth ? 'Smooth' : 'Stepped'}
              </button>
              <button
                type="button"
                onClick={() => onChangeConfig({ showAreaFill: !config.showAreaFill })}
                className={`px-2 py-1 rounded border transition-colors cursor-pointer ${
                  config.showAreaFill
                    ? 'border-zinc-500 bg-zinc-800 text-zinc-100'
                    : 'border-zinc-800 bg-zinc-950 text-zinc-400'
                }`}
              >
                Fill {config.showAreaFill ? 'On' : 'Off'}
              </button>
              <button
                type="button"
                onClick={() =>
                  onChangeConfig({ showAnomalyMarkers: !config.showAnomalyMarkers })
                }
                className={`px-2 py-1 rounded border transition-colors cursor-pointer ${
                  config.showAnomalyMarkers
                    ? 'border-zinc-500 bg-zinc-800 text-zinc-100'
                    : 'border-zinc-800 bg-zinc-950 text-zinc-400'
                }`}
              >
                Markers
              </button>
            </div>
          </div>

          {/* Anomaly Alert Threshold Slider */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-zinc-400 font-medium">
              <span>Trigger Threshold</span>
              <span className="font-mono tabular-nums text-zinc-200">
                {config.alertThreshold}%
              </span>
            </div>
            <input
              type="range"
              min={20}
              max={90}
              step={5}
              value={config.alertThreshold}
              onChange={(e) =>
                onChangeConfig({ alertThreshold: Number(e.target.value) })
              }
              aria-label="Intrusion trigger threshold"
              className="w-full accent-emerald-400 cursor-pointer"
            />
          </div>
        </div>
      )}

      {/* Main SVG Viewport */}
      <div className="relative p-4">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
          className="w-full h-[280px] sm:h-[310px] select-none overflow-visible"
          role="img"
          aria-label="Real-time packet inspection and intrusion detection graph"
        >
          <defs>
            <linearGradient id="sentinelAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={theme.primary} stopOpacity="0.34" />
              <stop offset="100%" stopColor={theme.primary} stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {config.mode !== 'radar' ? (
            <>
              {/* Cartesian Grid */}
              {gridRows > 0 &&
                Array.from({ length: gridRows + 1 }).map((_, idx) => {
                  const y = PAD_TOP + (innerHeight / gridRows) * idx;
                  const labelVal = Math.round(
                    maxThroughput - (maxThroughput / gridRows) * idx
                  );
                  return (
                    <g key={`row-${idx}`}>
                      <line
                        x1={PAD_LEFT}
                        y1={y}
                        x2={CHART_WIDTH - PAD_RIGHT}
                        y2={y}
                        stroke={theme.grid}
                        strokeWidth={1}
                      />
                      <text
                        x={PAD_LEFT - 8}
                        y={y + 4}
                        textAnchor="end"
                        fill="#71717a"
                        fontSize="10"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {labelVal}
                      </text>
                    </g>
                  );
                })}

              {gridCols > 0 &&
                Array.from({ length: gridCols + 1 }).map((_, idx) => {
                  const x = PAD_LEFT + (innerWidth / gridCols) * idx;
                  return (
                    <line
                      key={`col-${idx}`}
                      x1={x}
                      y1={PAD_TOP}
                      x2={x}
                      y2={PAD_TOP + innerHeight}
                      stroke={theme.grid}
                      strokeWidth={1}
                    />
                  );
                })}

              {/* Threshold Dashed Line */}
              <line
                x1={PAD_LEFT}
                y1={thresholdY}
                x2={CHART_WIDTH - PAD_RIGHT}
                y2={thresholdY}
                stroke={theme.danger}
                strokeWidth={1}
                strokeDasharray="5 4"
              />
              <text
                x={CHART_WIDTH - PAD_RIGHT - 4}
                y={thresholdY - 6}
                textAnchor="end"
                fill={theme.danger}
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                INTRUSION THRESHOLD ({config.alertThreshold}%)
              </text>

              {/* MODE 1: WAVEFORM OSCILLOSCOPE */}
              {config.mode === 'waveform' && (
                <>
                  {config.showAreaFill && areaPath && (
                    <path d={areaPath} fill="url(#sentinelAreaGrad)" />
                  )}
                  <path
                    d={throughputPath}
                    fill="none"
                    stroke={theme.primary}
                    strokeWidth={2}
                  />
                  <path
                    d={anomalyPath}
                    fill="none"
                    stroke={theme.warning}
                    strokeWidth={1.6}
                    strokeDasharray="3 2"
                  />
                  {config.showAnomalyMarkers &&
                    anomalyPoints.map((pt, idx) =>
                      pt.sample.flagged || pt.sample.anomalyScore >= config.alertThreshold ? (
                        <g key={pt.sample.id}>
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r={4.5}
                            fill={theme.danger}
                            stroke="#080B0A"
                            strokeWidth={1.5}
                          />
                          <line
                            x1={pt.x}
                            y1={PAD_TOP}
                            x2={pt.x}
                            y2={PAD_TOP + innerHeight}
                            stroke={theme.danger}
                            strokeOpacity={0.22}
                            strokeWidth={1}
                          />
                        </g>
                      ) : null
                    )}
                </>
              )}

              {/* MODE 2: PROTOCOL SPECTRUM BARS */}
              {config.mode === 'spectrum' &&
                samples.map((s, idx) => {
                  const barSlot = innerWidth / Math.max(samples.length, 1);
                  const barW = Math.max(4, barSlot * 0.68);
                  const x = PAD_LEFT + idx * barSlot + (barSlot - barW) / 2;
                  const totalH = (s.inboundKbps / maxThroughput) * innerHeight;
                  const anomH = (s.anomalyScore / 100) * innerHeight;
                  const isAlert = s.flagged || s.anomalyScore >= config.alertThreshold;
                  return (
                    <g key={s.id}>
                      <rect
                        x={x}
                        y={PAD_TOP + innerHeight - totalH}
                        width={barW}
                        height={Math.max(2, totalH)}
                        fill={theme.primary}
                        fillOpacity={config.showAreaFill ? 0.55 : 0.85}
                        rx={1}
                      />
                      <rect
                        x={x}
                        y={PAD_TOP + innerHeight - anomH}
                        width={barW}
                        height={Math.max(2, anomH)}
                        fill={isAlert ? theme.danger : theme.warning}
                        fillOpacity={0.9}
                        rx={1}
                      />
                    </g>
                  );
                })}

              {/* MODE 3: PACKET SCATTER MATRIX */}
              {config.mode === 'scatter' &&
                samples.map((s, idx) => {
                  const x =
                    PAD_LEFT +
                    (idx / Math.max(samples.length - 1, 1)) * innerWidth;
                  const yThroughput =
                    PAD_TOP +
                    innerHeight -
                    (s.inboundKbps / maxThroughput) * innerHeight;
                  const yAnomaly =
                    PAD_TOP + innerHeight - (s.anomalyScore / 100) * innerHeight;
                  const isAlert = s.flagged || s.anomalyScore >= config.alertThreshold;
                  return (
                    <g key={s.id}>
                      <line
                        x1={x}
                        y1={yThroughput}
                        x2={x}
                        y2={yAnomaly}
                        stroke={isAlert ? theme.danger : theme.grid}
                        strokeWidth={1}
                      />
                      <circle
                        cx={x}
                        cy={yThroughput}
                        r={3.5}
                        fill={theme.primary}
                      />
                      <circle
                        cx={x}
                        cy={yAnomaly}
                        r={isAlert ? 5.5 : 3.5}
                        fill={isAlert ? theme.danger : theme.warning}
                        fillOpacity={0.9}
                      />
                    </g>
                  );
                })}

              {/* Interactive Hover Hit Targets */}
              {samples.map((s, idx) => {
                const slot = innerWidth / Math.max(samples.length, 1);
                const x = PAD_LEFT + idx * slot;
                return (
                  <rect
                    key={`hit-${s.id}`}
                    x={x - slot / 2}
                    y={PAD_TOP}
                    width={slot}
                    height={innerHeight}
                    fill="transparent"
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                  />
                );
              })}

              {/* X-Axis Timestamps */}
              {samples.map((s, idx) => {
                if (idx % Math.max(1, Math.floor(samples.length / 6)) !== 0 && idx !== samples.length - 1) {
                  return null;
                }
                const x =
                  PAD_LEFT +
                  (idx / Math.max(samples.length - 1, 1)) * innerWidth;
                return (
                  <text
                    key={`xt-${s.id}`}
                    x={x}
                    y={CHART_HEIGHT - 8}
                    textAnchor="middle"
                    fill="#71717a"
                    fontSize="10"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {s.timestamp}
                  </text>
                );
              })}
            </>
          ) : (
            /* MODE 4: POLAR THREAT RADAR */
            <g transform={`translate(${CHART_WIDTH / 2}, ${CHART_HEIGHT / 2 + 4})`}>
              {[32, 64, 96, 120].map((r) => (
                <circle
                  key={r}
                  cx={0}
                  cy={0}
                  r={r}
                  fill="none"
                  stroke={theme.grid}
                  strokeWidth={1}
                />
              ))}
              {radarData.map((d) => {
                const x2 = Math.cos(d.angle) * 124;
                const y2 = Math.sin(d.angle) * 124;
                const lx = Math.cos(d.angle) * 144;
                const ly = Math.sin(d.angle) * 144;
                return (
                  <g key={d.proto}>
                    <line
                      x1={0}
                      y1={0}
                      x2={x2}
                      y2={y2}
                      stroke={theme.grid}
                      strokeWidth={1}
                    />
                    <text
                      x={lx}
                      y={ly + 4}
                      textAnchor="middle"
                      fill="#a1a1aa"
                      fontSize="11"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {d.proto} ({Math.round(d.avgAnomaly)}%)
                    </text>
                  </g>
                );
              })}
              {/* Polygon for Protocol Anomaly Radius */}
              <polygon
                points={radarData
                  .map((d) => {
                    const rad = Math.max(18, (d.avgAnomaly / 100) * 118);
                    return `${(Math.cos(d.angle) * rad).toFixed(1)},${(
                      Math.sin(d.angle) * rad
                    ).toFixed(1)}`;
                  })
                  .join(' ')}
                fill={theme.primary}
                fillOpacity={0.22}
                stroke={theme.primary}
                strokeWidth={2}
              />
              {/* Threshold Ring */}
              <circle
                cx={0}
                cy={0}
                r={(config.alertThreshold / 100) * 118}
                fill="none"
                stroke={theme.danger}
                strokeDasharray="4 4"
                strokeWidth={1.2}
              />
            </g>
          )}
        </svg>

        {/* Legend & Live Hover Readout */}
        <div className="mt-2 pt-3 border-t border-zinc-800/80 flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
          <div className="flex flex-wrap items-center gap-4 text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-3 h-0.5 inline-block"
                style={{ backgroundColor: theme.primary }}
              />
              Throughput (Kbps)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-3 h-0.5 inline-block"
                style={{ backgroundColor: theme.warning }}
              />
              Anomaly Index (%)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-2 h-2 rounded-xs inline-block"
                style={{ backgroundColor: theme.danger }}
              />
              Flagged Injection / Threshold Breach
            </span>
          </div>

          <div className="text-zinc-300 tabular-nums">
            {hoveredSample ? (
              <span>
                {hoveredSample.timestamp} · {hoveredSample.protocol} ·{' '}
                {hoveredSample.inboundKbps} Kbps · Anomaly {hoveredSample.anomalyScore}% · Src{' '}
                {hoveredSample.sourceIp}
                {hoveredSample.reason ? ` · ${hoveredSample.reason}` : ''}
              </span>
            ) : (
              <span className="text-zinc-500">
                Hover over telemetry nodes to inspect individual frames
              </span>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
