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
import { useTheme } from '../../../context/ThemeContext';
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
  const { palette } = useTheme();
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

  useEffect(() => {
    if (subView !== 'matrix_parallel' || !parallelRef.current || matrixRows.length === 0) return;

    const chart = echarts.init(parallelRef.current);

    chart.setOption({
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'item',
        backgroundColor: palette.surface,
        borderColor: palette.borderSubtle,
        borderWidth: 1,
        textStyle: { color: palette.textPrimary, fontFamily: 'JetBrains Mono', fontSize: 11 },
      },
      parallelAxis: [
        { dim: 0, name: 'Volume', nameTextStyle: { color: palette.textSecondary, fontSize: 11 } },
        { dim: 1, name: 'Velocity', nameTextStyle: { color: palette.textSecondary, fontSize: 11 } },
        { dim: 2, name: 'Degree', nameTextStyle: { color: palette.textSecondary, fontSize: 11 } },
        { dim: 3, name: 'Betweenness', nameTextStyle: { color: palette.textSecondary, fontSize: 11 } },
        { dim: 4, name: 'Risk Score', nameTextStyle: { color: palette.textSecondary, fontSize: 11 } },
        { dim: 5, name: 'Patterns', nameTextStyle: { color: palette.textSecondary, fontSize: 11 } },
      ],
      parallel: {
        left: '6%',
        right: '8%',
        bottom: '12%',
        top: '16%',
        parallelAxisDefault: {
          axisLine: { lineStyle: { color: palette.borderSubtle } },
          axisLabel: { color: palette.textMuted, fontFamily: 'JetBrains Mono', fontSize: 10 },
        },
      },
      series: [
        {
          name: 'Flagged',
          type: 'parallel',
          lineStyle: { width: 2, opacity: 0.85, color: palette.riskCritical.text },
          data: matrixRows
            .filter((r) => r.isFlagged)
            .map((r) => [r.volume, r.velocity, r.degree, r.betweenness, r.riskScore, r.patternCount]),
        },
        {
          name: 'Normal',
          type: 'parallel',
          lineStyle: { width: 1.2, opacity: 0.45, color: palette.primaryBlue },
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
  }, [subView, matrixRows, palette]);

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

        <select
          value={activeRow?.accountId || ''}
          onChange={(e) => setSelectedAccountId(e.target.value)}
          className="h-[34px] rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-[#3B82F6]"
        >
          {matrixRows.map((r) => (
            <option key={r.accountId} value={r.accountId}>
              {r.accountId} (Score: {r.riskScore})
            </option>
          ))}
        </select>
      </div>

      {subView === 'shap_hist' && shap && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  SHAP Feature Contributions — <span className="font-mono">{activeRow.accountId}</span>
                </h3>
                <p className="text-xs" style={{ color: palette.riskHigh.text }}>
                  Illustrative SHAP example (backend SHAP endpoint not yet connected)
                </p>
              </div>
              <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-[11px] font-mono tabular-nums text-[var(--text-primary)]">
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
                  <CartesianGrid stroke={palette.borderSubtle} strokeDasharray="3 3" horizontal={false} />
                  <XAxis
                    type="number"
                    domain={[-0.1, 0.35]}
                    tick={{ fill: palette.textMuted, fontSize: 11, fontFamily: 'JetBrains Mono' }}
                    axisLine={{ stroke: palette.borderSubtle }}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="feature"
                    width={120}
                    tick={{ fill: palette.textSecondary, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<DarkTooltip />} cursor={{ fill: palette.elevated }} />
                  <Bar dataKey="value" name="SHAP Impact" radius={[0, 4, 4, 0]} maxBarSize={20}>
                    {shap.contributions.map((c, idx) => (
                      <Cell
                        key={idx}
                        fill={c.value >= 0 ? palette.riskCritical.text : palette.primaryBlue}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  Anomaly Score Distribution
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Threshold: <span className="font-mono text-[var(--text-primary)]">{histogram.threshold}</span> · Selected:{' '}
                  <span className="font-mono" style={{ color: palette.riskHigh.text }}>
                    {activeRow.anomalyScore}
                  </span>
                </p>
              </div>
              <span className="text-[11px] text-[var(--text-muted)] flex items-center gap-1">
                <Info className="w-3.5 h-3.5" strokeWidth={1.5} />
                Not a calibrated fraud probability
              </span>
            </div>

            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={histogram.bins} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid stroke={palette.borderSubtle} strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: palette.textSecondary, fontSize: 11, fontFamily: 'JetBrains Mono' }}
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
                  <Legend wrapperStyle={{ fontSize: '11px', color: palette.textSecondary }} />
                  <Bar dataKey="normal" name="Normal" fill={palette.primaryBlue} radius={[4, 4, 0, 0]} />
                  <Bar dataKey="flagged" name="Flagged" fill={palette.riskCritical.text} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {subView === 'matrix_parallel' && (
        <div className="space-y-4">
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-2">
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Multivariate Parallel Coordinates
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                Compare Flagged vs. Normal accounts across volume, velocity, centrality, and risk.
              </p>
            </div>
            <div ref={parallelRef} className="w-full h-[290px]" />
          </div>

          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)] font-medium">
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
                          className="inline-flex items-center gap-1 hover:text-[var(--text-primary)] cursor-pointer"
                        >
                          {label}
                          <ArrowUpDown className="w-3 h-3" strokeWidth={1.5} />
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] font-mono tabular-nums">
                  {sortedMatrix.map((r) => (
                    <tr
                      key={r.accountId}
                      onClick={() => setSelectedAccountId(r.accountId)}
                      className={`hover:bg-[var(--bg-elevated)] h-[42px] cursor-pointer ${
                        activeRow?.accountId === r.accountId ? 'bg-[var(--bg-elevated)]' : ''
                      }`}
                    >
                      <td className="px-4 py-2 text-[var(--text-primary)] font-semibold">{r.accountId}</td>
                      <td className="px-4 py-2 flex items-center gap-2">
                        <RiskBadge severity={r.riskCategory} />
                        <span className="text-[var(--text-primary)]">{r.riskScore}</span>
                      </td>
                      <td className="px-4 py-2 text-[var(--text-secondary)]">{formatCurrencyINR(r.volume)}</td>
                      <td className="px-4 py-2 text-[var(--text-secondary)]">{r.connectivity}</td>
                      <td className="px-4 py-2 text-[var(--text-secondary)]">{r.velocity}</td>
                      <td className="px-4 py-2 text-[var(--text-primary)]">{r.patternCount}</td>
                      <td className="px-4 py-2" style={{ color: palette.primaryBlue }}>
                        {r.betweenness}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {subView === 'community_risk' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {communities.map((c) => (
            <div
              key={c.id}
              className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: c.color }} />
                  <span className="text-sm font-semibold font-mono text-[var(--text-primary)]">{c.id}</span>
                </div>
                <span className="text-xs font-mono tabular-nums text-[var(--text-primary)]">
                  Avg Risk: {c.avgRiskScore}/100
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs font-mono tabular-nums">
                <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2">
                  <span className="text-[var(--text-muted)] block text-[10px]">Size</span>
                  <span className="text-[var(--text-primary)]">{c.size} accounts</span>
                </div>
                <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2">
                  <span className="text-[var(--text-muted)] block text-[10px]">High+Crit</span>
                  <span style={{ color: palette.riskCritical.text }}>{c.highRiskCount} accounts</span>
                </div>
                <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2 col-span-2">
                  <span className="text-[var(--text-muted)] block text-[10px]">Total Volume</span>
                  <span className="text-[var(--text-primary)]">{formatCurrencyINR(c.totalVolume)}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={onOpenExplorer}
                className="motion-press w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-hover)] cursor-pointer"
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
