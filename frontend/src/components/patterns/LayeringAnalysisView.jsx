import { ArrowRight, Clock, Layers } from 'lucide-react';
import { formatCurrencyINR } from '../../data/dashboardMetrics';
import RiskBadge from '../ui/RiskBadge';
import { EmptyState } from '../ui/StateViews';

export default function LayeringAnalysisView({ chains }) {
  if (chains.length === 0) {
    return (
      <EmptyState
        icon={Layers}
        title="No multi-hop layering chains detected"
        description="Layering chains appear when funds pass through multiple intermediary accounts in sequence to obscure origin and destination."
      />
    );
  }

  return (
    <div className="space-y-4">
      {chains.map((chain) => (
        <div
          key={chain.id}
          className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <RiskBadge severity={chain.severity} />
              <span className="text-sm font-semibold font-mono text-[var(--text-primary)]">{chain.id}</span>
              <span className="text-xs font-mono tabular-nums text-[var(--text-secondary)]">
                {chain.hopCount} hops · Value retention: {chain.retentionPct}%
              </span>
            </div>
            <span className="text-xs text-[var(--text-muted)]">{chain.explanation}</span>
          </div>

          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 overflow-x-auto">
            <div className="flex items-center gap-2 min-w-max">
              <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-center">
                <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Source</p>
                <p className="text-xs font-mono font-semibold text-[var(--text-primary)]">{chain.source}</p>
              </div>

              {chain.hops.map((hop) => {
                const isDest = hop.destination_account === chain.destination;
                return (
                  <div key={hop.transaction_id} className="flex items-center gap-2">
                    <div className="flex flex-col items-center px-1">
                      <span className="text-[10px] font-mono tabular-nums" style={{ color: 'var(--risk-medium-text)' }}>
                        {formatCurrencyINR(hop.amount)}
                      </span>
                      <ArrowRight className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                      <span className="text-[10px] font-mono tabular-nums text-[var(--text-muted)]">
                        {hop.deltaMinutes > 0 ? `+${hop.deltaMinutes}m` : 't=0'}
                      </span>
                    </div>

                    <div
                      className="rounded-md border px-3 py-1.5 text-center"
                      style={
                        isDest
                          ? { borderColor: 'var(--risk-high-border)', backgroundColor: 'var(--risk-high-bg)' }
                          : { borderColor: 'var(--risk-medium-border)', backgroundColor: 'var(--risk-medium-bg)' }
                      }
                    >
                      <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                        {isDest ? 'Destination' : 'Intermediary'}
                      </p>
                      <p className="text-xs font-mono font-semibold text-[var(--text-primary)]">
                        {hop.destination_account}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] divide-y divide-[var(--border-subtle)]">
            {chain.hops.map((hop) => (
              <div
                key={hop.transaction_id}
                className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums"
              >
                <div className="flex items-center gap-2.5">
                  <span className="text-[var(--text-muted)]">Hop {hop.step}</span>
                  <span className="text-[var(--text-primary)]">{hop.transaction_id}</span>
                  <span className="text-[var(--text-secondary)]">
                    {hop.source_account} → {hop.destination_account}
                  </span>
                </div>
                <div className="flex items-center gap-4">
                  <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                    <Clock className="w-3 h-3" strokeWidth={1.5} />
                    {hop.deltaMinutes > 0 ? `+${hop.deltaMinutes} min` : 'Initial'}
                  </span>
                  <span className="text-[var(--text-primary)] font-semibold">{formatCurrencyINR(hop.amount)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
