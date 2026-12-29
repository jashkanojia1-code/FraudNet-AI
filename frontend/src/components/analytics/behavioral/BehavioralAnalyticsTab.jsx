import * as echarts from 'echarts';
import { Activity, Clock, Flame, Info, TrendingUp, Zap } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useTheme } from '../../../context/ThemeContext';
import {
  buildAmountBoxPlot,
  buildAnomalyScatterData,
  buildApproxRetention,
  buildBehavioralHeatmap,
  buildBurstDetections,
  buildCumulativeMovement,
  buildInterArrivalGaps,
  buildVelocitySeries,
} from '../../../data/behavioralAnalyticsBuilder';
import { formatCurrencyINR } from '../../../data/dashboardMetrics';
import DarkTooltip from '../../charts/DarkTooltip';
import { EmptyState } from '../../ui/StateViews';

const SUB_VIEWS = [
  { id: 'velocity', label: 'Velocity & Bursts', icon: Zap },
  { id: 'scatter_box', label: 'Anomaly Scatter & Box Plot', icon: Activity },
  { id: 'heatmap', label: 'Activity Heatmap', icon: Flame },
  { id: 'cumulative', label: 'Cumulative, Gaps & Retention', icon: TrendingUp },
];

export default function BehavioralAnalyticsTab({ transactions, detection, accountFilter }) {
  const { palette, isDark } = useTheme();
  const [subView, setSubView] = useState('velocity');
  const [granularity, setGranularity] = useState('hour');
  const [heatmapMetric, setHeatmapMetric] = useState('count');
  const [selectedTx, setSelectedTx] = useState(null);

  const scatterRef = useRef(null);
  const boxplotRef = useRef(null);
  const heatmapRef = useRef(null);

  const velocitySeries = useMemo(
    () => buildVelocitySeries(transactions, granularity, accountFilter),
    [transactions, granularity, accountFilter]
  );
  const bursts = useMemo(() => buildBurstDetections(transactions), [transactions]);
  const scatterData = useMemo(
    () => buildAnomalyScatterData(transactions, detection),
    [transactions, detection]
  );
  const boxPlot = useMemo(
    () => buildAmountBoxPlot(transactions, detection),
    [transactions, detection]
  );
  const heatmap = useMemo(
    () => buildBehavioralHeatmap(transactions, heatmapMetric),
    [transactions, heatmapMetric]
  );
  const cumulative = useMemo(
    () => buildCumulativeMovement(transactions, accountFilter),
    [transactions, accountFilter]
  );
  const interArrival = useMemo(() => buildInterArrivalGaps(transactions), [transactions]);
  const retention = useMemo(() => buildApproxRetention(transactions), [transactions]);

  // ECharts: Anomaly Scatter Plot
  useEffect(() => {
    if (subView !== 'scatter_box' || !scatterRef.current || scatterData.length === 0) return;
    const chart = echarts.init(scatterRef.current);

    chart.setOption({
      backgroundColor: 'transparent',
      grid: { top: 24, right: 20, bottom: 42, left: 64 },
      tooltip: {
        trigger: 'item',
        backgroundColor: palette.surface,
        borderColor: palette.borderSubtle,
        borderWidth: 1,
        textStyle: { color: palette.textPrimary, fontFamily: 'JetBrains Mono', fontSize: 12 },
        formatter: (p) => {
          const d = p.data.raw;
          return `${d.transactionId} (${d.isFlagged ? 'Flagged' : 'Unflagged'})<br/>${d.source} → ${d.destination}<br/>Velocity: ${d.velocity} · Amount: ${formatCurrencyINR(d.amount)}`;
        },
      },
      xAxis: {
        type: 'value',
        name: 'Account Velocity (txns)',
        nameLocation: 'middle',
        nameGap: 26,
        nameTextStyle: { color: palette.textMuted, fontSize: 11 },
        axisLine: { lineStyle: { color: palette.borderSubtle } },
        axisLabel: { color: palette.textMuted, fontFamily: 'JetBrains Mono', fontSize: 11 },
        splitLine: { lineStyle: { color: palette.borderSubtle, type: 'dashed' } },
      },
      yAxis: {
        type: 'value',
        name: 'Amount (INR)',
        nameTextStyle: { color: palette.textMuted, fontSize: 11 },
        axisLine: { show: false },
        axisLabel: { color: palette.textMuted, fontFamily: 'JetBrains Mono', fontSize: 11 },
        splitLine: { lineStyle: { color: palette.borderSubtle, type: 'dashed' } },
      },
      series: [
        {
          type: 'scatter',
          symbolSize: 12,
          data: scatterData.map((d) => ({
            value: [d.velocity, d.amount],
            raw: d,
            itemStyle: {
              color: d.isFlagged ? palette.riskCritical.text : palette.primaryBlue,
              opacity: 0.85,
            },
          })),
        },
      ],
    });

    chart.on('click', (params) => {
      if (params.data?.raw) setSelectedTx(params.data.raw);
    });

    const obs = new ResizeObserver(() => chart.resize());
    obs.observe(scatterRef.current);
    return () => {
      obs.disconnect();
      chart.dispose();
    };
  }, [subView, scatterData, palette]);

  // ECharts: Box Plot
  useEffect(() => {
    if (subView !== 'scatter_box' || !boxplotRef.current || transactions.length === 0) return;
    const chart = echarts.init(boxplotRef.current);

    chart.setOption({
      backgroundColor: 'transparent',
      grid: { top: 24, right: 20, bottom: 32, left: 64 },
      tooltip: {
        trigger: 'item',
        backgroundColor: palette.surface,
        borderColor: palette.borderSubtle,
        borderWidth: 1,
        textStyle: { color: palette.textPrimary, fontFamily: 'JetBrains Mono', fontSize: 12 },
      },
      xAxis: {
        type: 'category',
        data: boxPlot.categories,
        axisLine: { lineStyle: { color: palette.borderSubtle } },
        axisLabel: { color: palette.textPrimary, fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        axisLine: { show: false },
        axisLabel: { color: palette.textMuted, fontFamily: 'JetBrains Mono', fontSize: 11 },
        splitLine: { lineStyle: { color: palette.borderSubtle, type: 'dashed' } },
      },
      series: [
        {
          name: 'Amount Distribution',
          type: 'boxplot',
          data: boxPlot.boxData,
          itemStyle: {
            color: palette.elevated,
            borderColor: palette.primaryBlue,
            borderWidth: 1.5,
          },
        },
        {
          name: 'Outliers',
          type: 'scatter',
          data: boxPlot.outliers,
          itemStyle: { color: palette.riskHigh.text },
        },
      ],
    });

    const obs = new ResizeObserver(() => chart.resize());
    obs.observe(boxplotRef.current);
    return () => {
      obs.disconnect();
      chart.dispose();
    };
  }, [subView, boxPlot, transactions.length, palette]);

  // ECharts: Day x Hour Behavioral Heatmap
  useEffect(() => {
    if (subView !== 'heatmap' || !heatmapRef.current || transactions.length === 0) return;
    const chart = echarts.init(heatmapRef.current);

    chart.setOption({
      backgroundColor: 'transparent',
      tooltip: {
        position: 'top',
        backgroundColor: palette.surface,
        borderColor: palette.borderSubtle,
        borderWidth: 1,
        textStyle: { color: palette.textPrimary, fontFamily: 'JetBrains Mono', fontSize: 12 },
        formatter: (p) => {
          const [h, d, v] = p.value;
          const formatted = heatmapMetric === 'volume' ? formatCurrencyINR(v) : `${v} txns`;
          return `${heatmap.yLabels[d]} ${heatmap.xLabels[h]}: <strong>${formatted}</strong>`;
        },
      },
      grid: { top: 12, right: 16, bottom: 32, left: 48 },
      xAxis: {
        type: 'category',
        data: heatmap.xLabels,
        axisLine: { lineStyle: { color: palette.borderSubtle } },
        axisLabel: { color: palette.textMuted, fontFamily: 'JetBrains Mono', fontSize: 10 },
      },
      yAxis: {
        type: 'category',
        data: heatmap.yLabels,
        axisLine: { show: false },
        axisLabel: { color: palette.textSecondary, fontSize: 11 },
      },
      visualMap: {
        min: 0,
        max: heatmap.maxVal,
        show: false,
        inRange: {
          color: isDark
            ? ['#111113', '#1E293B', '#3B82F6', '#FB923C', '#F87171']
            : ['#F4F4F5', '#DBEAFE', '#93C5FD', '#FDBA74', '#FCA5A5'],
        },
      },
      series: [
        {
          type: 'heatmap',
          data: heatmap.data,
          itemStyle: { borderColor: palette.canvas, borderWidth: 1 },
        },
      ],
    });

    const obs = new ResizeObserver(() => chart.resize());
    obs.observe(heatmapRef.current);
    return () => {
      obs.disconnect();
      chart.dispose();
    };
  }, [subView, heatmap, heatmapMetric, transactions.length, palette, isDark]);

  if (transactions.length === 0) {
    return (
      <EmptyState
        icon={Activity}
        title="No behavioral transactions match current filters"
        description="Reset your global filters or load a dataset to inspect velocity, anomaly scatter, heatmaps, and retention."
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="inline-flex flex-wrap rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 gap-1">
        {SUB_VIEWS.map((v) => {
          const Icon = v.icon;
          const active = subView === v.id;
          return (
            <button
              key={v.id}
              type="button"
              onClick={() => setSubView(v.id)}
              className={`motion-press inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium cursor-pointer ${
                active
                  ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-subtle)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
              }`}
            >
              <Icon className="w-3.5 h-3.5" strokeWidth={1.5} />
              {v.label}
            </button>
          );
        })}
      </div>

      {subView === 'velocity' && (
        <div className="space-y-4">
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">Transaction Velocity</h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Count and spike detection aggregated by {granularity}
                </p>
              </div>
              <div className="inline-flex rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5 gap-0.5">
                {['minute', 'hour', 'day'].map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGranularity(g)}
                    className={`px-2.5 py-1 rounded text-[11px] font-mono cursor-pointer ${
                      granularity === g
                        ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>

            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={velocitySeries} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid stroke={palette.borderSubtle} strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="bucket"
                    tick={{ fill: palette.textMuted, fontSize: 10, fontFamily: 'JetBrains Mono' }}
                    axisLine={{ stroke: palette.borderSubtle }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: palette.textMuted, fontSize: 11, fontFamily: 'JetBrains Mono' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<DarkTooltip />} cursor={{ fill: palette.elevated }} />
                  <Bar dataKey="count" name="Txns" radius={[4, 4, 0, 0]} maxBarSize={32}>
                    {velocitySeries.map((entry, idx) => (
                      <Cell key={idx} fill={entry.isSpike ? palette.riskHigh.text : palette.primaryBlue} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--border-subtle)]">
              <h4 className="text-xs font-semibold text-[var(--text-primary)]">Temporal Burst Detection</h4>
            </div>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
                  <th className="px-4 py-2">Account</th>
                  <th className="px-4 py-2">Window</th>
                  <th className="px-4 py-2">Tx Count</th>
                  <th className="px-4 py-2">Total Amount</th>
                  <th className="px-4 py-2">Baseline</th>
                  <th className="px-4 py-2">Burst Magnitude</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] font-mono tabular-nums">
                {bursts.map((b) => (
                  <tr key={b.accountId} className="hover:bg-[var(--bg-elevated)] h-[40px]">
                    <td className="px-4 py-2 text-[var(--text-primary)] font-semibold">{b.accountId}</td>
                    <td className="px-4 py-2 text-[var(--text-secondary)]">{b.windowLabel}</td>
                    <td className="px-4 py-2 text-[var(--text-primary)]">{b.txCount}</td>
                    <td className="px-4 py-2 text-[var(--text-primary)]">{formatCurrencyINR(b.totalAmount)}</td>
                    <td className="px-4 py-2 text-[var(--text-muted)]">{b.baseline}</td>
                    <td className="px-4 py-2 font-semibold" style={{ color: palette.riskHigh.text }}>
                      {b.magnitude}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subView === 'scatter_box' && (
        <div className="space-y-4">
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 flex items-center gap-2 text-xs text-[var(--text-secondary)]">
            <Info className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.5} />
            High transaction value alone does not indicate fraud. Click any point in the scatter plot to inspect the transaction.
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-2">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Transaction Anomaly Scatter (Velocity vs. Amount)
              </h3>
              <div ref={scatterRef} className="w-full h-[320px]" />
            </div>
            <div className="lg:col-span-5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-2">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">Amount Distribution Box Plot</h3>
              <div ref={boxplotRef} className="w-full h-[320px]" />
            </div>
          </div>

          {selectedTx && (
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs font-mono tabular-nums">
              <span className="text-[var(--text-primary)]">
                Selected: <strong>{selectedTx.transactionId}</strong> · {selectedTx.source} → {selectedTx.destination}
              </span>
              <span className="text-[var(--text-secondary)]">
                Amount: {formatCurrencyINR(selectedTx.amount)} · Velocity: {selectedTx.velocity} txns
              </span>
            </div>
          )}
        </div>
      )}

      {subView === 'heatmap' && (
        <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Behavioral Activity Heatmap (Day × Hour UTC)
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                Identifies normal activity hours vs. unusual off-hour transaction clusters
              </p>
            </div>
            <div className="inline-flex rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5 gap-0.5">
              {['count', 'volume'].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setHeatmapMetric(m)}
                  className={`px-2.5 py-1 rounded text-[11px] font-mono cursor-pointer ${
                    heatmapMetric === m
                      ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {m === 'count' ? 'Tx Count' : 'Tx Volume'}
                </button>
              ))}
            </div>
          </div>
          <div ref={heatmapRef} className="w-full h-[300px]" />
        </div>
      )}

      {subView === 'cumulative' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-2">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">Cumulative Money Movement</h3>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={cumulative} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                    <CartesianGrid stroke={palette.borderSubtle} strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="time"
                      tick={{ fill: palette.textMuted, fontSize: 10, fontFamily: 'JetBrains Mono' }}
                      axisLine={{ stroke: palette.borderSubtle }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fill: palette.textMuted, fontSize: 10, fontFamily: 'JetBrains Mono' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip content={<DarkTooltip />} />
                    <Legend wrapperStyle={{ fontSize: '11px', color: palette.textSecondary }} />
                    <Area
                      type="monotone"
                      dataKey="cumIn"
                      name="Cumulative In"
                      stroke={palette.primaryBlue}
                      fill={palette.primaryBlue}
                      fillOpacity={0.12}
                    />
                    <Area
                      type="monotone"
                      dataKey="cumOut"
                      name="Cumulative Out"
                      stroke={palette.riskHigh.text}
                      fill={palette.riskHigh.text}
                      fillOpacity={0.1}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-2">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Transaction Inter-Arrival Gaps (Minutes)
              </h3>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={interArrival} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid stroke={palette.borderSubtle} strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="pair" hide />
                    <YAxis
                      tick={{ fill: palette.textMuted, fontSize: 11, fontFamily: 'JetBrains Mono' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip content={<DarkTooltip />} cursor={{ fill: palette.elevated }} />
                    <Bar dataKey="gapMinutes" name="Gap (min)" radius={[4, 4, 0, 0]} maxBarSize={28}>
                      {interArrival.map((entry, idx) => (
                        <Cell
                          key={idx}
                          fill={entry.isShort ? palette.riskCritical.text : palette.primaryBlue}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[var(--text-secondary)]" strokeWidth={1.5} />
                Money Retention Analysis (Account-Level Approximation)
              </h4>
              <span className="text-[11px] text-[var(--text-muted)]">
                Approximation based on account inflow/outflow timestamps — does not trace individual rupee attribution.
              </span>
            </div>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
                  <th className="px-4 py-2">Account</th>
                  <th className="px-4 py-2">Approx. Hold Time</th>
                  <th className="px-4 py-2">Total Inflow</th>
                  <th className="px-4 py-2">Total Outflow</th>
                  <th className="px-4 py-2">Retained %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] font-mono tabular-nums">
                {retention.map((r) => (
                  <tr key={r.accountId} className="hover:bg-[var(--bg-elevated)] h-[40px]">
                    <td className="px-4 py-2 text-[var(--text-primary)] font-semibold">{r.accountId}</td>
                    <td className="px-4 py-2" style={{ color: palette.riskHigh.text }}>
                      {r.approxHoldMin} min
                    </td>
                    <td className="px-4 py-2 text-[var(--text-secondary)]">{formatCurrencyINR(r.totalIn)}</td>
                    <td className="px-4 py-2 text-[var(--text-primary)]">{formatCurrencyINR(r.totalOut)}</td>
                    <td className="px-4 py-2 text-[var(--text-secondary)]">{r.retentionRatioPct}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
