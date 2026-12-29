import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import DarkTooltip from './DarkTooltip';

export default function PatternDistributionChart({ data }) {
  const hasAny = data.some((d) => d.count > 0);

  return (
    <div className="rounded-md border border-[#27272A] bg-[#111113] p-4 flex flex-col gap-3">
      <div>
        <h3 className="text-sm font-semibold tracking-tight text-[#FAFAFA]">Fraud Pattern Distribution</h3>
        <p className="text-xs text-[#71717A]">Frequency of detected suspicious network patterns</p>
      </div>

      {!hasAny ? (
        <div className="h-52 flex items-center justify-center text-xs text-[#71717A]">
          No suspicious patterns detected in current dataset.
        </div>
      ) : (
        <div className="h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
              <CartesianGrid stroke="#27272A" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="pattern"
                tick={{ fill: '#A1A1AA', fontSize: 11 }}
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
              <Bar dataKey="count" name="Alerts" fill="#3B82F6" radius={[4, 4, 0, 0]} maxBarSize={38} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
