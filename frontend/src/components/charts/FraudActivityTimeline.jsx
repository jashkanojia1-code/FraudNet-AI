import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useTheme } from '../../context/ThemeContext';
import DarkTooltip from './DarkTooltip';

export default function FraudActivityTimeline({ data }) {
  const { palette } = useTheme();

  return (
    <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold tracking-tight text-[var(--text-primary)]">
            Fraud Activity Timeline
          </h3>
          <p className="text-xs text-[var(--text-muted)]">
            Total transactions vs. suspicious activity and alerts by hour (UTC)
          </p>
        </div>
      </div>

      {data.length === 0 ? (
        <div className="h-60 flex items-center justify-center text-xs text-[var(--text-muted)]">
          No timestamped transactions available for timeline.
        </div>
      ) : (
        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid stroke={palette.borderSubtle} strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="time"
                tick={{ fill: palette.textMuted, fontSize: 11, fontFamily: 'JetBrains Mono' }}
                axisLine={{ stroke: palette.borderSubtle }}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fill: palette.textMuted, fontSize: 11, fontFamily: 'JetBrains Mono' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<DarkTooltip />} />
              <Legend wrapperStyle={{ fontSize: '11px', color: palette.textSecondary, paddingTop: '8px' }} />
              <Line
                type="monotone"
                dataKey="totalVolume"
                name="Total Txns"
                stroke={palette.primaryBlue}
                strokeWidth={1.75}
                dot={{ r: 3, fill: palette.primaryBlue }}
                activeDot={{ r: 4 }}
              />
              <Line
                type="monotone"
                dataKey="suspiciousVolume"
                name="Suspicious Txns"
                stroke={palette.riskHigh.text}
                strokeWidth={1.75}
                dot={{ r: 3, fill: palette.riskHigh.text }}
                activeDot={{ r: 4 }}
              />
              <Line
                type="monotone"
                dataKey="alerts"
                name="Fraud Alerts"
                stroke={palette.riskCritical.text}
                strokeWidth={1.75}
                dot={{ r: 3, fill: palette.riskCritical.text }}
                activeDot={{ r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
