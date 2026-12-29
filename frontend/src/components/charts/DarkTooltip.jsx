export default function DarkTooltip({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="rounded-md border border-[#27272A] bg-[#111113] px-3 py-2 text-xs">
      {label && <p className="font-mono text-[#A1A1AA] mb-1.5">{label}</p>}
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4 font-mono tabular-nums">
            <span className="flex items-center gap-1.5 text-[#A1A1AA]">
              <span
                className="w-2 h-2 rounded-full inline-block"
                style={{ backgroundColor: entry.color || entry.fill || '#FAFAFA' }}
              />
              {entry.name}
            </span>
            <span className="text-[#FAFAFA] font-semibold">{entry.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
