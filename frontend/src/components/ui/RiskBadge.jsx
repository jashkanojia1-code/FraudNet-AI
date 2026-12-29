const RISK_STYLES = {
  critical: {
    label: 'Critical',
    style: {
      color: 'var(--risk-critical-text)',
      borderColor: 'var(--risk-critical-border)',
      backgroundColor: 'var(--risk-critical-bg)',
    },
  },
  high: {
    label: 'High',
    style: {
      color: 'var(--risk-high-text)',
      borderColor: 'var(--risk-high-border)',
      backgroundColor: 'var(--risk-high-bg)',
    },
  },
  medium: {
    label: 'Medium',
    style: {
      color: 'var(--risk-medium-text)',
      borderColor: 'var(--risk-medium-border)',
      backgroundColor: 'var(--risk-medium-bg)',
    },
  },
  normal: {
    label: 'Normal',
    style: {
      color: 'var(--risk-normal-text)',
      borderColor: 'var(--risk-normal-border)',
      backgroundColor: 'var(--risk-normal-bg)',
    },
  },
  low: {
    label: 'Low',
    style: {
      color: 'var(--risk-normal-text)',
      borderColor: 'var(--risk-normal-border)',
      backgroundColor: 'var(--risk-normal-bg)',
    },
  },
};

export default function RiskBadge({ severity = 'normal', label }) {
  const key = String(severity).toLowerCase();
  const item = RISK_STYLES[key] || RISK_STYLES.normal;

  return (
    <span
      style={item.style}
      className="inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium font-mono tabular-nums"
    >
      {label || item.label}
    </span>
  );
}
