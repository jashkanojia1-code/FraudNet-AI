import { ArrowRight, RefreshCw } from 'lucide-react';
import { formatCurrencyINR } from '../../data/dashboardMetrics';
import RiskBadge from '../ui/RiskBadge';
import { EmptyState } from '../ui/StateViews';

export default function CircularCycleView({ cycles, activeCycleId, onHighlightCycle }) {
  if (cycles.length === 0) {
    return (
      <EmptyState
        icon={RefreshCw}
        title="No circular transaction cycles detected"
        description="Circular cycles appear when funds move through multiple intermediary accounts and return to an originating account."
      />
    );
  }

  return (
    <div className="space-y-4">
      {cycles.map((cycle) => {
        const isActive = activeCycleId === cycle.id;
        return (
          <div
            key={cycle.id}
            className="rounded-md border p-4 space-y-4 transition-colors"
            style={{
              borderColor: isActive ? 'var(--risk-critical-border)' : 'var(--border-subtle)',
              backgroundColor: isActive ? 'var(--risk-critical-bg)' : 'var(--bg-surface)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <RiskBadge severity={cycle.severity} />
                <span className="text-sm font-semibold font-mono text-[var(--text-primary)]">{cycle.id}</span>
                <span className="text-xs font-mono tabular-nums text-[var(--text-secondary)]">
                  Length: {cycle.cycleLength} hops · Total: {formatCurrencyINR(cycle.totalAmount)}
                </span>
              </div>

              <button
                type="button"
                onClick={() => onHighlightCycle(isActive ? null : cycle)}
                className={`motion-press rounded-md border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                  isActive
                    ? 'border-[var(--accent-bg)] bg-[var(--accent-bg)] text-[var(--accent-fg)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--border-hover)]'
                }`}
              >
                {isActive ? 'Showing in Graph' : 'Highlight in Graph'}
              </button>
            </div>

            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 flex flex-wrap items-center gap-2">
              {cycle.accounts.map((acc, idx) => (
                <div key={`${acc}_${idx}`} className="flex items-center gap-2">
                  <span
                    className="rounded-md border px-2.5 py-1 text-xs font-mono"
                    style={
                      idx === 0
                        ? {
                            borderColor: 'var(--risk-critical-border)',
                            backgroundColor: 'var(--risk-critical-bg)',
                            color: 'var(--risk-critical-text)',
                          }
                        : {
                            borderColor: 'var(--border-subtle)',
                            backgroundColor: 'var(--bg-surface)',
                            color: 'var(--text-primary)',
                          }
                    }
                  >
                    {acc} {idx === 0 ? '(Origin)' : ''}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-[var(--text-muted)]" strokeWidth={1.5} />
                </div>
              ))}
              <span
                className="rounded-md border px-2.5 py-1 text-xs font-mono"
                style={{
                  borderColor: 'var(--risk-critical-border)',
                  backgroundColor: 'var(--risk-critical-bg)',
                  color: 'var(--risk-critical-text)',
                }}
              >
                {cycle.endAccount} (Return)
              </span>
            </div>

            {cycle.hops.length > 0 && (
              <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] divide-y divide-[var(--border-subtle)]">
                {cycle.hops.map((hop, idx) => (
                  <div
                    key={hop.transaction_id}
                    className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-[var(--text-muted)]">#{idx + 1}</span>
                      <span className="text-[var(--text-primary)]">{hop.transaction_id}</span>
                      <span className="text-[var(--text-secondary)]">
                        {hop.source_account} → {hop.destination_account}
                      </span>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="text-[var(--text-muted)]">{new Date(hop.timestamp).toLocaleString()}</span>
                      <span className="text-[var(--text-primary)] font-semibold">{formatCurrencyINR(hop.amount)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
