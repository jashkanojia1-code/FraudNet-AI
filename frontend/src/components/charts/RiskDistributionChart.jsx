import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { useTheme } from '../../context/ThemeContext';
import DarkTooltip from './DarkTooltip';

export default function RiskDistributionChart({ data, totalAccounts }) {
  const { palette } = useTheme();

  const colorMap = {
    low: palette.riskNormal.text,
    medium: palette.riskMedium.text,
    high: palette.riskHigh.text,
    critical: palette.riskCritical.text,
  };

  const themedData = data.map((d) => ({ ...d, color: colorMap[d.key] || d.color }));
  const nonZeroData = themedData.filter((d) => d.value > 0);

  return (
    <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 flex flex-col gap-3">
      <div>
        <h3 className="text-sm font-semibold tracking-tight text-[var(--text-primary)]">
          Account Risk Distribution
        </h3>
        <p className="text-xs text-[var(--text-muted)]">Accounts grouped by highest detected risk tier</p>
      </div>

      {nonZeroData.length === 0 ? (
        <div className="h-48 flex items-center justify-center text-xs text-[var(--text-muted)]">
          No account risk data available.
        </div>
      ) : (
        <div className="h-44 w-full relative">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={nonZeroData}
                dataKey="value"
                nameKey="name"
                innerRadius={48}
                outerRadius={70}
                paddingAngle={2}
                stroke={palette.surface}
                strokeWidth={2}
              >
                {nonZeroData.map((entry) => (
                  <Cell key={entry.key} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip content={<DarkTooltip />} />
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-lg font-semibold font-mono tabular-nums text-[var(--text-primary)]">
              {totalAccounts}
            </span>
            <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Accounts</span>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[var(--border-subtle)]">
        {themedData.map((item) => (
          <div key={item.key} className="flex items-center justify-between text-xs px-1">
            <span className="flex items-center gap-1.5 text-[var(--text-secondary)]">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }} />
              {item.name.replace(' Risk', '')}
            </span>
            <span className="font-mono tabular-nums text-[var(--text-primary)]">{item.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
