import { Info, Network } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useTheme } from '../../../context/ThemeContext';
import DarkTooltip from '../../charts/DarkTooltip';
import RiskBadge from '../../ui/RiskBadge';
import { EmptyState } from '../../ui/StateViews';

const CENTRALITY_INFO = {
  degree: {
    label: 'Degree Centrality',
    description: 'Proportion of direct counterparties connected to an account. High degree often reflects busy hubs or merchants.',
  },
  betweenness: {
    label: 'Betweenness Centrality',
    description: 'How often an account sits on shortest transfer paths between other accounts—highlights potential bridge or mule intermediaries.',
  },
  closeness: {
    label: 'Closeness Centrality',
    description: 'How quickly an account can reach or be reached by other accounts across the network.',
  },
  eigenvector: {
    label: 'Eigenvector Centrality',
    description: 'Measures connection to other well-connected accounts in the graph.',
  },
};

export default function CentralityAnalysisView({ rows, onSelectAccount }) {
  const { palette } = useTheme();
  const [metric, setMetric] = useState('betweenness');

  const ranked = useMemo(
    () => [...rows].sort((a, b) => b[metric] - a[metric]),
    [rows, metric]
  );

  if (rows.length === 0) {
    return (
      <EmptyState
        icon={Network}
        title="No centrality metrics available"
        description="Load transactions to compute degree, betweenness, closeness, and eigenvector centrality."
      />
    );
  }

  const info = CENTRALITY_INFO[metric];

  return (
    <div className="space-y-4">
      <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1 gap-1">
            {Object.entries(CENTRALITY_INFO).map(([key, meta]) => (
              <button
                key={key}
                type="button"
                onClick={() => setMetric(key)}
                className={`motion-press rounded px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                  metric === key
                    ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-subtle)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                }`}
              >
                {meta.label.replace(' Centrality', '')}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 text-[11px] text-[var(--text-secondary)]">
            <Info className="w-3.5 h-3.5 text-[var(--text-muted)]" strokeWidth={1.5} />
            <span>High structural importance does not automatically imply fraud risk.</span>
          </div>
        </div>

        <p className="text-xs text-[var(--text-secondary)]">{info.description}</p>

        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={ranked.slice(0, 10)} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid stroke={palette.borderSubtle} strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="accountId"
                tick={{ fill: palette.textPrimary, fontSize: 11, fontFamily: 'JetBrains Mono' }}
                axisLine={{ stroke: palette.borderSubtle }}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: palette.textMuted, fontSize: 11, fontFamily: 'JetBrains Mono' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<DarkTooltip />} cursor={{ fill: palette.elevated }} />
              <Bar dataKey={metric} name={info.label} fill={palette.primaryBlue} radius={[4, 4, 0, 0]} maxBarSize={32} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)] font-medium">
                <th className="px-4 py-2.5">Rank</th>
                <th className="px-4 py-2.5">Account ID</th>
                <th className="px-4 py-2.5">{info.label}</th>
                <th className="px-4 py-2.5">In / Out</th>
                <th className="px-4 py-2.5">Community</th>
                <th className="px-4 py-2.5">Risk Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] font-mono tabular-nums">
              {ranked.map((row, idx) => (
                <tr
                  key={row.accountId}
                  onClick={() => onSelectAccount?.(row.accountId)}
                  className="hover:bg-[var(--bg-elevated)] transition-colors h-[42px] cursor-pointer"
                >
                  <td className="px-4 py-2 text-[var(--text-muted)]">#{idx + 1}</td>
                  <td className="px-4 py-2 text-[var(--text-primary)] font-semibold">{row.accountId}</td>
                  <td className="px-4 py-2 font-semibold" style={{ color: palette.primaryBlue }}>
                    {row[metric]}
                  </td>
                  <td className="px-4 py-2 text-[var(--text-secondary)]">
                    {row.incomingCount} in / {row.outgoingCount} out
                  </td>
                  <td className="px-4 py-2 text-[var(--text-secondary)]">{row.communityId}</td>
                  <td className="px-4 py-2 flex items-center gap-2">
                    <RiskBadge severity={row.riskCategory} />
                    <span className="text-[var(--text-primary)]">{row.riskScore}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
