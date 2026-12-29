import GhostLoader from '../components/GhostLoader';
import RiskBadge from '../components/ui/RiskBadge';
import { EmptyState, ErrorBanner } from '../components/ui/StateViews';

export default function SectionPlaceholder({ title, detection, dataMode, loading, statusError, onDismissError }) {
  const alerts = detection?.alerts || [];
  const networks = detection?.networks || [];
  const totalTx = detection?.summary?.total_transactions || 0;

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {statusError && (
        <ErrorBanner title="Detection Notice" message={statusError} onDismiss={onDismissError} />
      )}

      {loading && (
        <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 flex items-center gap-3">
          <GhostLoader />
          <div>
            <p className="text-xs font-medium text-[var(--text-primary)]">Running network detection...</p>
            <p className="text-[11px] text-[var(--text-muted)]">Analyzing transaction relationships</p>
          </div>
        </div>
      )}

      <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-semibold tracking-tight text-[var(--text-primary)]">{title}</h2>
          <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 text-[11px] font-mono text-[var(--text-secondary)]">
            {dataMode === 'mock' ? 'Illustrative Mock' : 'Live Dataset'}
          </span>
        </div>

        <div className="flex items-center gap-3 font-mono tabular-nums text-xs">
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5">
            <span className="text-[var(--text-muted)]">TXN </span>
            <span className="text-[var(--text-primary)] font-semibold">{totalTx}</span>
          </div>
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5">
            <span className="text-[var(--text-muted)]">NET </span>
            <span className="text-[var(--text-primary)] font-semibold">{networks.length}</span>
          </div>
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5">
            <span className="text-[var(--text-muted)]">ALERTS </span>
            <span className="text-[var(--text-primary)] font-semibold">{alerts.length}</span>
          </div>
        </div>
      </div>

      {alerts.length === 0 ? (
        <EmptyState
          title="No alerts in current detection run"
          description="Upload a populated transaction CSV or run detection on the sample dataset to populate this view."
        />
      ) : (
        <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden divide-y divide-[var(--border-subtle)]">
          {alerts.map((alert, idx) => (
            <div key={`${alert.pattern_type}_${idx}`} className="px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <RiskBadge severity={alert.severity} />
                <span className="text-xs font-mono text-[var(--text-primary)]">{alert.pattern_type}</span>
              </div>
              <span className="text-xs text-[var(--text-secondary)]">{alert.short_explanation}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
