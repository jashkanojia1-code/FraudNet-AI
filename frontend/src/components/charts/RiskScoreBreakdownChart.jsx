import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import DarkTooltip from './DarkTooltip';

export default function RiskScoreBreakdownChart({ profile, dataMode }) {
  if (!profile) return null;

  return (
    <div className="rounded-md border border-[#27272A] bg-[#111113] p-4 flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold tracking-tight text-[#FAFAFA]">
            Risk Score Factor Breakdown — <span className="font-mono">{profile.accountId}</span>
          </h3>
          <p className="text-xs text-[#71717A]">
            {dataMode === 'mock'
              ? 'Illustrative rule-based factor weights (mock scoring)'
              : 'Rule-based indicator contributions from detected patterns'}
          </p>
        </div>
        <span className="rounded-md border border-[#27272A] bg-[#09090B] px-2.5 py-1 text-xs font-mono tabular-nums text-[#FAFAFA]">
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
            <CartesianGrid stroke="#27272A" strokeDasharray="3 3" horizontal={false} />
            <XAxis
              type="number"
              domain={[0, 35]}
              tick={{ fill: '#71717A', fontSize: 11, fontFamily: 'JetBrains Mono' }}
              axisLine={{ stroke: '#27272A' }}
              tickLine={false}
            />
            <YAxis
              type="category"
              dataKey="factor"
              width={104}
              tick={{ fill: '#A1A1AA', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip content={<DarkTooltip />} cursor={{ fill: '#18181B' }} />
            <Bar dataKey="points" name="Risk Points" radius={[0, 4, 4, 0]} maxBarSize={20}>
              {profile.factors.map((entry, idx) => (
                <Cell
                  key={idx}
                  fill={entry.points >= 24 ? '#F87171' : entry.points >= 14 ? '#FB923C' : '#3B82F6'}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
