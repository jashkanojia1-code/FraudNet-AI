const RISK_STYLES = {
  critical: {
    label: 'Critical',
    className: 'text-[#F87171] border-[#7F1D1D] bg-[rgba(239,68,68,0.10)]',
  },
  high: {
    label: 'High',
    className: 'text-[#FB923C] border-[#7C2D12] bg-[rgba(249,115,22,0.10)]',
  },
  medium: {
    label: 'Medium',
    className: 'text-[#FACC15] border-[#713F12] bg-[rgba(234,179,8,0.10)]',
  },
  normal: {
    label: 'Normal',
    className: 'text-[#94A3B8] border-[#334155] bg-[rgba(148,163,184,0.08)]',
  },
  low: {
    label: 'Low',
    className: 'text-[#94A3B8] border-[#334155] bg-[rgba(148,163,184,0.08)]',
  },
};

export default function RiskBadge({ severity = 'normal', label }) {
  const key = String(severity).toLowerCase();
  const style = RISK_STYLES[key] || RISK_STYLES.normal;

  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium font-mono tabular-nums ${style.className}`}
    >
      {label || style.label}
    </span>
  );
}
