import * as echarts from 'echarts';
import { ArrowUpDown, BarChart2, GitCommitHorizontal, Info, Layers, ShieldAlert } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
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
import { formatCurrencyINR } from '../../../data/dashboardMetrics';
import {
  buildAnomalyHistogram,
  buildIllustrativeShapWaterfall,
  buildRiskMatrixRows,
} from '../../../data/riskIntelligenceBuilder';
import DarkTooltip from '../../charts/DarkTooltip';
import RiskBadge from '../../ui/RiskBadge';
import { EmptyState } from '../../ui/StateViews';

const SUB_VIEWS = [
  { id: 'shap_hist', label: 'SHAP Waterfall & Anomaly Dist.', icon: BarChart2 },
  { id: 'matrix_parallel', label: 'Risk Matrix & Parallel Coords', icon: GitCommitHorizontal },
  { id: 'community_risk', label: 'Community Risk Comparison', icon: Layers },
];

export default function RiskIntelligenceTab({
  transactions,
  detection,
  centralityRows,
  communities,
  onOpenExplorer,
}) {
  const [subView, setSubView] = useState('shap_hist');
  const [sortKey, setSortKey] = useState('riskScore');
  const [sortAsc, setSortAsc] = useState(false);
  const [selectedAccountId, setSelectedAccountId] = useState(null);

  const parallelRef = useRef(null);

  const matrixRows = useMemo(
    () => buildRiskMatrixRows(transactions, detection, centralityRows),
    [transactions, detection, centralityRows]
  );

  const sortedMatrix = useMemo(() => {
    return [...matrixRows].sort((a, b) =>
      sortAsc ? a[sortKey] - b[sortKey] : b[sortKey] - a[sortKey]
    );
  }, [matrixRows, sortKey, sortAsc]);

  const activeRow =
    matrixRows.find((r) => r.accountId === selectedAccountId) || matrixRows[0] || null;

  const shap = useMemo(() => buildIllustrativeShapWaterfall(activeRow), [activeRow]);
  const histogram = useMemo(() => buildAnomalyHistogram(matrixRows, 0.65), [matrixRows]);

  // ECharts Parallel Coordinates Plot
  useEffect(() => {
    if (subView !== 'matrix_parallel' || !parallelRef.current || matrixRows.length === 0) return;

    const chart = echarts.init(parallelRef.current);

    chart.setOption({
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'item',
        backgroundColor: '#111113',
        borderColor: '#27272A',
        borderWidth: 1,
        textStyle: { color: '#FAFAFA', fontFamily: 'JetBrains Mono', fontSize: 11 },
      },
      parallelAxis: [
        { dim: 0, name: 'Volume', nameTextStyle: { color: '#A1A1AA', fontSize: 11 } },
        { dim: 1, name: 'Velocity', nameTextStyle: { color: '#A1A1AA', fontSize: 11 } },
        { dim: 2, name: 'Degree', nameTextStyle: { color: '#A1A1AA', fontSize: 11 } },
        { dim: 3, name: 'Betweenness', nameTextStyle: { color: '#A1A1AA', fontSize: 11 } },
        { dim: 4, name: 'Risk Score', nameTextStyle: { color: '#A1A1AA', fontSize: 11 } },
        { dim: 5, name: 'Patterns', nameTextStyle: { color: '#A1A1AA', fontSize: 11 } },
      ],
      parallel: {
        left: '6%',
        right: '8%',
        bottom: '12%',
        top: '16%',
        parallelAxisDefault: {
          axisLine: { lineStyle: { color: '#27272A' } },
          axisLabel: { color: '#71717A', fontFamily: 'JetBrains Mono', fontSize: 10 },
        },
      },
      series: [
        {
          name: 'Flagged',
          type: 'parallel',
          lineStyle: { width: 2, opacity: 0.85, color: '#F87171' },
          data: matrixRows
            .filter((r) => r.isFlagged)
            .map((r) => [r.volume, r.velocity, r.degree, r.betweenness, r.riskScore, r.patternCount]),
        },
        {
          name: 'Normal',
          type: 'parallel',
          lineStyle: { width: 1.2, opacity: 0.45, color: '#3B82F6' },
          data: matrixRows
            .filter((r) => !r.isFlagged)
            .map((r) => [r.volume, r.velocity, r.degree, r.betweenness, r.riskScore, r.patternCount]),
        },
      ],
    });

    const obs = new ResizeObserver(() => chart.resize());
    obs.observe(parallelRef.current);
    return () => {
      obs.disconnect();
      chart.dispose();
    };
  }, [subView, matrixRows]);

  if (matrixRows.length === 0) {
    return (
      <EmptyState
        icon={ShieldAlert}
        title="No risk intelligence data matches current filters"
        description="Adjust global filters or load a transaction dataset to inspect SHAP contributions, risk matrix, and parallel coordinates."
      />
    );
  }

  function handleSort(key) {
    if (sortKey === key) setSortAsc((prev) => !prev);
    else {
      setSortKey(key);
      setSortAsc(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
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

        <select
          value={activeRow?.accountId || ''}
          onChange={(e) => setSelectedAccountId(e.target.value)}
          className="h-[34px] rounded-md border border-[#27272A] bg-[#111113] px-3 text-xs font-mono text-[#FAFAFA] focus:outline-none focus:border-[#3B82F6]"
        >
          {matrixRows.map((r) => (
            <option key={r.accountId} value={r.accountId}>
              {r.accountId} (Score: {r.riskScore})
            </option>
          ))}
        </select>
      </div>

      {/* Sub-view 1: Illustrative SHAP Waterfall & Anomaly Score Histogram */}
      {subView === 'shap_hist' && shap && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-md border border-[#27272A] bg-[#111113] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-[#FAFAFA]">
                  SHAP Feature Contributions — <span className="font-mono">{activeRow.accountId}</span>
                </h3>
                <p className="text-xs text-[#FB923C]">
                  Illustrative SHAP example (backend SHAP endpoint not yet connected)
                </p>
              </div>
              <span className="rounded-md border border-[#27272A] bg-[#09090B] px-2.5 py-1 text-[11px] font-mono tabular-nums text-[#FAFAFA]">
                Base {shap.baseValue} → Output {shap.finalOutput}
              </span>
            </div>

            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={shap.contributions}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 28, bottom: 4 }}
                >
                  <CartesianGrid stroke="#27272A" strokeDasharray="3 3" horizontal={false} />
                  <XAxis
                    type="number"
                    domain={[-0.1, 0.35]}
                    tick={{ fill: '#71717A', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                    axisLine={{ stroke: '#27272A' }}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="feature"
                    width={120}
                    tick={{ fill: '#A1A1AA', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<DarkTooltip />} cursor={{ fill: '#18181B' }} />
                  <Bar dataKey="value" name="SHAP Impact" radius={[0, 4, 4, 0]} maxBarSize={20}>
                    {shap.contributions.map((c, idx) => (
                      <Cell key={idx} fill={c.value >= 0 ? '#F87171' : '#3B82F6'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-md border border-[#27272A] bg-[#111113] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-[#FAFAFA]">Anomaly Score Distribution</h3>
                <p className="text-xs text-[#71717A]">
                  Threshold: <span className="font-mono text-[#FAFAFA]">{histogram.threshold}</span> · Selected:{' '}
                  <span className="font-mono text-[#FB923C]">{activeRow.anomalyScore}</span>
                </p>
              </div>
              <span className="text-[11px] text-[#71717A] flex items-center gap-1">
                <Info className="w-3.5 h-3.5" strokeWidth={1.5} />
                Not a calibrated fraud probability
              </span>
            </div>

            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={histogram.bins} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid stroke="#27272A" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#A1A1AA', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                    axisLine={{ stroke: '#27272A' }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: '#71717A', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<DarkTooltip />} cursor={{ fill: '#18181B' }} />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Bar dataKey="normal" name="Normal" fill="#3B82F6" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="flagged" name="Flagged" fill="#F87171" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Sub-view 2: Account Risk Matrix & Parallel Coordinates */}
      {subView === 'matrix_parallel' && (
        <div className="space-y-4">
          <div className="rounded-md border border-[#27272A] bg-[#111113] p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-[#FAFAFA]">
                  Multivariate Parallel Coordinates
                </h3>
                <p className="text-xs text-[#71717A]">
                  Compare Flagged (red) vs. Normal (blue) accounts across volume, velocity, centrality, and risk.
                </p>
              </div>
            </div>
            <div ref={parallelRef} className="w-full h-[290px]" />
          </div>

          <div className="rounded-md border border-[#27272A] bg-[#111113] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#27272A] text-[#A1A1AA] font-medium">
                    <th className="px-4 py-2.5">Account</th>
                    {[
                      ['riskScore', 'Risk Score'],
                      ['volume', 'Volume'],
                      ['connectivity', 'Peers'],
                      ['velocity', 'Velocity'],
                      ['patternCount', 'Patterns'],
                      ['betweenness', 'Betweenness'],
                    ].map(([key, label]) => (
                      <th key={key} className="px-4 py-2.5">
                        <button
                          type="button"
                          onClick={() => handleSort(key)}
                          className="inline-flex items-center gap-1 hover:text-[#FAFAFA] cursor-pointer"
                        >
                          {label}
                          <ArrowUpDown className="w-3 h-3" strokeWidth={1.5} />
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#27272A] font-mono tabular-nums">
                  {sortedMatrix.map((r) => (
                    <tr
                      key={r.accountId}
                      onClick={() => setSelectedAccountId(r.accountId)}
                      className={`hover:bg-[#18181B] h-[42px] cursor-pointer ${
                        activeRow?.accountId === r.accountId ? 'bg-[#18181B]' : ''
                      }`}
                    >
                      <td className="px-4 py-2 text-[#FAFAFA] font-semibold">{r.accountId}</td>
                      <td className="px-4 py-2 flex items-center gap-2">
                        <RiskBadge severity={r.riskCategory} />
                        <span className="text-[#FAFAFA]">{r.riskScore}</span>
                      </td>
                      <td className="px-4 py-2 text-[#A1A1AA]">{formatCurrencyINR(r.volume)}</td>
                      <td className="px-4 py-2 text-[#A1A1AA]">{r.connectivity}</td>
                      <td className="px-4 py-2 text-[#A1A1AA]">{r.velocity}</td>
                      <td className="px-4 py-2 text-[#FAFAFA]">{r.patternCount}</td>
                      <td className="px-4 py-2 text-[#3B82F6]">{r.betweenness}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Sub-view 3: Community Risk Comparison */}
      {subView === 'community_risk' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {communities.map((c) => (
            <div
              key={c.id}
              className="rounded-md border border-[#27272A] bg-[#111113] p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: c.color }} />
                  <span className="text-sm font-semibold font-mono text-[#FAFAFA]">{c.id}</span>
                </div>
                <span className="text-xs font-mono tabular-nums text-[#FAFAFA]">
                  Avg Risk: {c.avgRiskScore}/100
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs font-mono tabular-nums">
                <div className="rounded-md border border-[#27272A] bg-[#09090B] p-2">
                  <span className="text-[#71717A] block text-[10px]">Size</span>
                  <span className="text-[#FAFAFA]">{c.size} accounts</span>
                </div>
                <div className="rounded-md border border-[#27272A] bg-[#09090B] p-2">
                  <span className="text-[#71717A] block text-[10px]">High+Crit</span>
                  <span className="text-[#F87171]">{c.highRiskCount} accounts</span>
                </div>
                <div className="rounded-md border border-[#27272A] bg-[#09090B] p-2 col-span-2">
                  <span className="text-[#71717A] block text-[10px]">Total Volume</span>
                  <span className="text-[#FAFAFA]">{formatCurrencyINR(c.totalVolume)}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={onOpenExplorer}
                className="w-full rounded-md border border-[#27272A] bg-[#18181B] py-1.5 text-xs font-medium text-[#FAFAFA] hover:bg-[#27272A] cursor-pointer"
              >
                Open in Network Explorer
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
