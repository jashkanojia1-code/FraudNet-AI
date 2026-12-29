import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import DarkTooltip from './DarkTooltip';

export default function RiskDistributionChart({ data, totalAccounts }) {
  const nonZeroData = data.filter((d) => d.value > 0);

  return (
    <div className="rounded-md border border-[#27272A] bg-[#111113] p-4 flex flex-col gap-3">
      <div>
        <h3 className="text-sm font-semibold tracking-tight text-[#FAFAFA]">Account Risk Distribution</h3>
        <p className="text-xs text-[#71717A]">Accounts grouped by highest detected risk tier</p>
      </div>

      {nonZeroData.length === 0 ? (
        <div className="h-48 flex items-center justify-center text-xs text-[#71717A]">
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
                stroke="#111113"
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
            <span className="text-lg font-semibold font-mono tabular-nums text-[#FAFAFA]">{totalAccounts}</span>
            <span className="text-[10px] uppercase tracking-wider text-[#71717A]">Accounts</span>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[#27272A]">
        {data.map((item) => (
          <div key={item.key} className="flex items-center justify-between text-xs px-1">
            <span className="flex items-center gap-1.5 text-[#A1A1AA]">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }} />
              {item.name.replace(' Risk', '')}
            </span>
            <span className="font-mono tabular-nums text-[#FAFAFA]">{item.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
