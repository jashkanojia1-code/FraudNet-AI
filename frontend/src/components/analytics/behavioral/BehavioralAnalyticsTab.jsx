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
        backgroundColor: '#111113',
        borderColor: '#27272A',
        borderWidth: 1,
        textStyle: { color: '#FAFAFA', fontFamily: 'JetBrains Mono', fontSize: 12 },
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
        nameTextStyle: { color: '#71717A', fontSize: 11 },
        axisLine: { lineStyle: { color: '#27272A' } },
        axisLabel: { color: '#71717A', fontFamily: 'JetBrains Mono', fontSize: 11 },
        splitLine: { lineStyle: { color: '#27272A', type: 'dashed' } },
      },
      yAxis: {
        type: 'value',
        name: 'Amount (INR)',
        nameTextStyle: { color: '#71717A', fontSize: 11 },
        axisLine: { show: false },
        axisLabel: { color: '#71717A', fontFamily: 'JetBrains Mono', fontSize: 11 },
        splitLine: { lineStyle: { color: '#27272A', type: 'dashed' } },
      },
      series: [
        {
          type: 'scatter',
          symbolSize: 12,
          data: scatterData.map((d) => ({
            value: [d.velocity, d.amount],
            raw: d,
            itemStyle: {
              color: d.isFlagged ? '#F87171' : '#3B82F6',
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
  }, [subView, scatterData]);

  // ECharts: Box Plot
  useEffect(() => {
    if (subView !== 'scatter_box' || !boxplotRef.current || transactions.length === 0) return;
    const chart = echarts.init(boxplotRef.current);

    chart.setOption({
      backgroundColor: 'transparent',
      grid: { top: 24, right: 20, bottom: 32, left: 64 },
      tooltip: {
        trigger: 'item',
        backgroundColor: '#111113',
        borderColor: '#27272A',
        borderWidth: 1,
        textStyle: { color: '#FAFAFA', fontFamily: 'JetBrains Mono', fontSize: 12 },
      },
      xAxis: {
        type: 'category',
        data: boxPlot.categories,
        axisLine: { lineStyle: { color: '#27272A' } },
        axisLabel: { color: '#FAFAFA', fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        axisLine: { show: false },
        axisLabel: { color: '#71717A', fontFamily: 'JetBrains Mono', fontSize: 11 },
        splitLine: { lineStyle: { color: '#27272A', type: 'dashed' } },
      },
      series: [
        {
          name: 'Amount Distribution',
          type: 'boxplot',
          data: boxPlot.boxData,
          itemStyle: {
            color: '#18181B',
            borderColor: '#3B82F6',
            borderWidth: 1.5,
          },
        },
        {
          name: 'Outliers',
          type: 'scatter',
          data: boxPlot.outliers,
          itemStyle: { color: '#FB923C' },
        },
      ],
    });

    const obs = new ResizeObserver(() => chart.resize());
    obs.observe(boxplotRef.current);
    return () => {
      obs.disconnect();
      chart.dispose();
    };
  }, [subView, boxPlot, transactions.length]);

  // ECharts: Day x Hour Behavioral Heatmap
  useEffect(() => {
    if (subView !== 'heatmap' || !heatmapRef.current || transactions.length === 0) return;
    const chart = echarts.init(heatmapRef.current);

    chart.setOption({
      backgroundColor: 'transparent',
      tooltip: {
        position: 'top',
        backgroundColor: '#111113',
        borderColor: '#27272A',
        borderWidth: 1,
        textStyle: { color: '#FAFAFA', fontFamily: 'JetBrains Mono', fontSize: 12 },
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
        axisLine: { lineStyle: { color: '#27272A' } },
        axisLabel: { color: '#71717A', fontFamily: 'JetBrains Mono', fontSize: 10 },
      },
      yAxis: {
        type: 'category',
        data: heatmap.yLabels,
        axisLine: { show: false },
        axisLabel: { color: '#A1A1AA', fontSize: 11 },
      },
      visualMap: {
        min: 0,
        max: heatmap.maxVal,
        show: false,
        inRange: { color: ['#111113', '#1E293B', '#3B82F6', '#FB923C', '#F87171'] },
      },
      series: [
        {
          type: 'heatmap',
          data: heatmap.data,
          itemStyle: { borderColor: '#09090B', borderWidth: 1 },
        },
      ],
    });

    const obs = new ResizeObserver(() => chart.resize());
    obs.observe(heatmapRef.current);
    return () => {
      obs.disconnect();
      chart.dispose();
    };
  }, [subView, heatmap, heatmapMetric, transactions.length]);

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
      <div className="inline-flex flex-wrap rounded-md border border-[#27272A] bg-[#111113] p-1 gap-1">
        {SUB_VIEWS.map((v) => {
          const Icon = v.icon;
          const active = subView === v.id;
          return (
            <button
              key={v.id}
              type="button"
              onClick={() => setSubView(v.id)}
              className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium cursor-pointer ${
                active
                  ? 'bg-[#18181B] text-[#FAFAFA] border border-[#27272A]'
                  : 'text-[#A1A1AA] hover:text-[#FAFAFA] border border-transparent'
              }`}
            >
              <Icon className="w-3.5 h-3.5" strokeWidth={1.5} />
              {v.label}
            </button>
          );
        })}
      </div>

      {/* Sub-view 1: Transaction Velocity & Burst Detection */}
      {subView === 'velocity' && (
        <div className="space-y-4">
          <div className="rounded-md border border-[#27272A] bg-[#111113] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-[#FAFAFA]">Transaction Velocity</h3>
                <p className="text-xs text-[#71717A]">Count and spike detection aggregated by {granularity}</p>
              </div>
              <div className="inline-flex rounded-md border border-[#27272A] bg-[#09090B] p-0.5 gap-0.5">
                {['minute', 'hour', 'day'].map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGranularity(g)}
                    className={`px-2.5 py-1 rounded text-[11px] font-mono cursor-pointer ${
                      granularity === g ? 'bg-[#18181B] text-[#FAFAFA]' : 'text-[#71717A] hover:text-[#FAFAFA]'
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
                  <CartesianGrid stroke="#27272A" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="bucket" tick={{ fill: '#71717A', fontSize: 10, fontFamily: 'JetBrains Mono' }} axisLine={{ stroke: '#27272A' }} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fill: '#71717A', fontSize: 11, fontFamily: 'JetBrains Mono' }} axisLine={false} tickLine={false} />
                  <Tooltip content={<DarkTooltip />} cursor={{ fill: '#18181B' }} />
                  <Bar dataKey="count" name="Txns" radius={[4, 4, 0, 0]} maxBarSize={32}>
                    {velocitySeries.map((entry, idx) => (
                      <Cell key={idx} fill={entry.isSpike ? '#FB923C' : '#3B82F6'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-md border border-[#27272A] bg-[#111113] overflow-hidden">
            <div className="px-4 py-3 border-b border-[#27272A]">
              <h4 className="text-xs font-semibold text-[#FAFAFA]">Temporal Burst Detection</h4>
            </div>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#27272A] text-[#A1A1AA]">
                  <th className="px-4 py-2">Account</th>
                  <th className="px-4 py-2">Window</th>
                  <th className="px-4 py-2">Tx Count</th>
                  <th className="px-4 py-2">Total Amount</th>
                  <th className="px-4 py-2">Baseline</th>
                  <th className="px-4 py-2">Burst Magnitude</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#27272A] font-mono tabular-nums">
                {bursts.map((b) => (
                  <tr key={b.accountId} className="hover:bg-[#18181B] h-[40px]">
                    <td className="px-4 py-2 text-[#FAFAFA] font-semibold">{b.accountId}</td>
                    <td className="px-4 py-2 text-[#A1A1AA]">{b.windowLabel}</td>
                    <td className="px-4 py-2 text-[#FAFAFA]">{b.txCount}</td>
                    <td className="px-4 py-2 text-[#FAFAFA]">{formatCurrencyINR(b.totalAmount)}</td>
                    <td className="px-4 py-2 text-[#71717A]">{b.baseline}</td>
                    <td className="px-4 py-2 text-[#FB923C] font-semibold">{b.magnitude}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Sub-view 2: Anomaly Scatter & Box Plot */}
      {subView === 'scatter_box' && (
        <div className="space-y-4">
          <div className="rounded-md border border-[#27272A] bg-[#111113] px-3.5 py-2 flex items-center gap-2 text-xs text-[#A1A1AA]">
            <Info className="w-4 h-4 text-[#71717A]" strokeWidth={1.5} />
            High transaction value alone does not indicate fraud. Click any point in the scatter plot to inspect the transaction.
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 rounded-md border border-[#27272A] bg-[#111113] p-4 space-y-2">
              <h3 className="text-sm font-semibold text-[#FAFAFA]">Transaction Anomaly Scatter (Velocity vs. Amount)</h3>
              <div ref={scatterRef} className="w-full h-[320px]" />
            </div>
            <div className="lg:col-span-5 rounded-md border border-[#27272A] bg-[#111113] p-4 space-y-2">
              <h3 className="text-sm font-semibold text-[#FAFAFA]">Amount Distribution Box Plot</h3>
              <div ref={boxplotRef} className="w-full h-[320px]" />
            </div>
          </div>

          {selectedTx && (
            <div className="rounded-md border border-[#27272A] bg-[#111113] p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs font-mono tabular-nums">
              <span className="text-[#FAFAFA]">
                Selected: <strong>{selectedTx.transactionId}</strong> · {selectedTx.source} → {selectedTx.destination}
              </span>
              <span className="text-[#A1A1AA]">
                Amount: {formatCurrencyINR(selectedTx.amount)} · Velocity: {selectedTx.velocity} txns
              </span>
            </div>
          )}
        </div>
      )}

      {/* Sub-view 3: Behavioral Activity Heatmap */}
      {subView === 'heatmap' && (
        <div className="rounded-md border border-[#27272A] bg-[#111113] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[#FAFAFA]">Behavioral Activity Heatmap (Day × Hour UTC)</h3>
              <p className="text-xs text-[#71717A]">Identifies normal activity hours vs. unusual off-hour transaction clusters</p>
            </div>
            <div className="inline-flex rounded-md border border-[#27272A] bg-[#09090B] p-0.5 gap-0.5">
              {['count', 'volume'].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setHeatmapMetric(m)}
                  className={`px-2.5 py-1 rounded text-[11px] font-mono cursor-pointer ${
                    heatmapMetric === m ? 'bg-[#18181B] text-[#FAFAFA]' : 'text-[#71717A] hover:text-[#FAFAFA]'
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

      {/* Sub-view 4: Cumulative Movement, Inter-arrival & Approx Retention */}
      {subView === 'cumulative' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-md border border-[#27272A] bg-[#111113] p-4 space-y-2">
              <h3 className="text-sm font-semibold text-[#FAFAFA]">Cumulative Money Movement</h3>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={cumulative} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                    <CartesianGrid stroke="#27272A" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="time" tick={{ fill: '#71717A', fontSize: 10, fontFamily: 'JetBrains Mono' }} axisLine={{ stroke: '#27272A' }} tickLine={false} />
                    <YAxis tick={{ fill: '#71717A', fontSize: 10, fontFamily: 'JetBrains Mono' }} axisLine={false} tickLine={false} />
                    <Tooltip content={<DarkTooltip />} />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Area type="monotone" dataKey="cumIn" name="Cumulative In" stroke="#3B82F6" fill="#3B82F6" fillOpacity={0.12} />
                    <Area type="monotone" dataKey="cumOut" name="Cumulative Out" stroke="#FB923C" fill="#FB923C" fillOpacity={0.10} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-md border border-[#27272A] bg-[#111113] p-4 space-y-2">
              <h3 className="text-sm font-semibold text-[#FAFAFA]">Transaction Inter-Arrival Gaps (Minutes)</h3>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={interArrival} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid stroke="#27272A" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="pair" hide />
                    <YAxis tick={{ fill: '#71717A', fontSize: 11, fontFamily: 'JetBrains Mono' }} axisLine={false} tickLine={false} />
                    <Tooltip content={<DarkTooltip />} cursor={{ fill: '#18181B' }} />
                    <Bar dataKey="gapMinutes" name="Gap (min)" radius={[4, 4, 0, 0]} maxBarSize={28}>
                      {interArrival.map((entry, idx) => (
                        <Cell key={idx} fill={entry.isShort ? '#F87171' : '#3B82F6'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="rounded-md border border-[#27272A] bg-[#111113] overflow-hidden">
            <div className="px-4 py-3 border-b border-[#27272A] flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-semibold text-[#FAFAFA] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#A1A1AA]" strokeWidth={1.5} />
                Money Retention Analysis (Account-Level Approximation)
              </h4>
              <span className="text-[11px] text-[#71717A]">
                Approximation based on account inflow/outflow timestamps — does not trace individual rupee attribution.
              </span>
            </div>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#27272A] text-[#A1A1AA]">
                  <th className="px-4 py-2">Account</th>
                  <th className="px-4 py-2">Approx. Hold Time</th>
                  <th className="px-4 py-2">Total Inflow</th>
                  <th className="px-4 py-2">Total Outflow</th>
                  <th className="px-4 py-2">Retained %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#27272A] font-mono tabular-nums">
                {retention.map((r) => (
                  <tr key={r.accountId} className="hover:bg-[#18181B] h-[40px]">
                    <td className="px-4 py-2 text-[#FAFAFA] font-semibold">{r.accountId}</td>
                    <td className="px-4 py-2 text-[#FB923C]">{r.approxHoldMin} min</td>
                    <td className="px-4 py-2 text-[#A1A1AA]">{formatCurrencyINR(r.totalIn)}</td>
                    <td className="px-4 py-2 text-[#FAFAFA]">{formatCurrencyINR(r.totalOut)}</td>
                    <td className="px-4 py-2 text-[#A1A1AA]">{r.retentionRatioPct}%</td>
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
