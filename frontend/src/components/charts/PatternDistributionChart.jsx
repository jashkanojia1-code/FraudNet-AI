import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useTheme } from '../../context/ThemeContext';
import DarkTooltip from './DarkTooltip';

export default function PatternDistributionChart({ data }) {
  const { palette } = useTheme();
  const hasAny = data.some((d) => d.count > 0);

  return (
    <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 flex flex-col gap-3">
      <div>
        <h3 className="text-sm font-semibold tracking-tight text-[var(--text-primary)]">
          Fraud Pattern Distribution
        </h3>
        <p className="text-xs text-[var(--text-muted)]">Frequency of detected suspicious network patterns</p>
      </div>

      {!hasAny ? (
        <div className="h-52 flex items-center justify-center text-xs text-[var(--text-muted)]">
          No suspicious patterns detected in current dataset.
        </div>
      ) : (
        <div className="h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
              <CartesianGrid stroke={palette.borderSubtle} strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="pattern"
                tick={{ fill: palette.textSecondary, fontSize: 11 }}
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
              <Bar dataKey="count" name="Alerts" fill={palette.primaryBlue} radius={[4, 4, 0, 0]} maxBarSize={38} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
