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
import DarkTooltip from './DarkTooltip';

export default function FraudActivityTimeline({ data }) {
  return (
    <div className="rounded-md border border-[#27272A] bg-[#111113] p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold tracking-tight text-[#FAFAFA]">Fraud Activity Timeline</h3>
          <p className="text-xs text-[#71717A]">Total transactions vs. suspicious activity and alerts by hour (UTC)</p>
        </div>
      </div>

      {data.length === 0 ? (
        <div className="h-60 flex items-center justify-center text-xs text-[#71717A]">
          No timestamped transactions available for timeline.
        </div>
      ) : (
        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid stroke="#27272A" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="time"
                tick={{ fill: '#71717A', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                axisLine={{ stroke: '#27272A' }}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fill: '#71717A', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<DarkTooltip />} />
              <Legend
                wrapperStyle={{ fontSize: '11px', color: '#A1A1AA', paddingTop: '8px' }}
              />
              <Line
                type="monotone"
                dataKey="totalVolume"
                name="Total Txns"
                stroke="#3B82F6"
                strokeWidth={1.75}
                dot={{ r: 3, fill: '#3B82F6' }}
                activeDot={{ r: 4 }}
              />
              <Line
                type="monotone"
                dataKey="suspiciousVolume"
                name="Suspicious Txns"
                stroke="#FB923C"
                strokeWidth={1.75}
                dot={{ r: 3, fill: '#FB923C' }}
                activeDot={{ r: 4 }}
              />
              <Line
                type="monotone"
                dataKey="alerts"
                name="Fraud Alerts"
                stroke="#F87171"
                strokeWidth={1.75}
                dot={{ r: 3, fill: '#F87171' }}
                activeDot={{ r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
