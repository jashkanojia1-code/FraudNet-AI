import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useTheme } from '../../context/ThemeContext';
import DarkTooltip from './DarkTooltip';

export default function RiskScoreBreakdownChart({ profile, dataMode }) {
  const { palette } = useTheme();
  if (!profile) return null;

  return (
    <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold tracking-tight text-[var(--text-primary)]">
            Risk Score Factor Breakdown — <span className="font-mono">{profile.accountId}</span>
          </h3>
          <p className="text-xs text-[var(--text-muted)]">
            {dataMode === 'mock'
              ? 'Illustrative rule-based factor weights (mock scoring)'
              : 'Rule-based indicator contributions from detected patterns'}
          </p>
        </div>
        <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs font-mono tabular-nums text-[var(--text-primary)]">
          Total: {profile.overallScore}/100
        </span>
      </div>

      <div className="h-60 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={profile.factors}
            layout="vertical"
            margin={{ top: 4, right: 16, left: 16, bottom: 4 }}
          >
            <CartesianGrid stroke={palette.borderSubtle} strokeDasharray="3 3" horizontal={false} />
            <XAxis
              type="number"
              domain={[0, 35]}
              tick={{ fill: palette.textMuted, fontSize: 11, fontFamily: 'JetBrains Mono' }}
              axisLine={{ stroke: palette.borderSubtle }}
              tickLine={false}
            />
            <YAxis
              type="category"
              dataKey="factor"
              width={104}
              tick={{ fill: palette.textSecondary, fontSize: 11 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip content={<DarkTooltip />} cursor={{ fill: palette.elevated }} />
            <Bar dataKey="points" name="Risk Points" radius={[0, 4, 4, 0]} maxBarSize={20}>
              {profile.factors.map((entry, idx) => (
                <Cell
                  key={idx}
                  fill={
                    entry.points >= 24
                      ? palette.riskCritical.text
                      : entry.points >= 14
                      ? palette.riskHigh.text
                      : palette.primaryBlue
                  }
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
