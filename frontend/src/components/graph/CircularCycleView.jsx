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
            className={`rounded-md border p-4 space-y-4 transition-colors ${
              isActive
                ? 'border-[#7F1D1D] bg-[#141012]'
                : 'border-[#27272A] bg-[#111113]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <RiskBadge severity={cycle.severity} />
                <span className="text-sm font-semibold font-mono text-[#FAFAFA]">{cycle.id}</span>
                <span className="text-xs font-mono tabular-nums text-[#A1A1AA]">
                  Length: {cycle.cycleLength} hops · Total: {formatCurrencyINR(cycle.totalAmount)}
                </span>
              </div>

              <button
                type="button"
                onClick={() => onHighlightCycle(isActive ? null : cycle)}
                className={`rounded-md border px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                  isActive
                    ? 'border-[#FAFAFA] bg-[#FAFAFA] text-[#09090B]'
                    : 'border-[#27272A] bg-[#18181B] text-[#FAFAFA] hover:bg-[#27272A]'
                }`}
              >
                {isActive ? 'Showing in Graph' : 'Highlight in Graph'}
              </button>
            </div>

            {/* Visual Cycle Path */}
            <div className="rounded-md border border-[#27272A] bg-[#09090B] p-3 flex flex-wrap items-center gap-2">
              {cycle.accounts.map((acc, idx) => (
                <div key={`${acc}_${idx}`} className="flex items-center gap-2">
                  <span
                    className={`rounded-md border px-2.5 py-1 text-xs font-mono ${
                      idx === 0
                        ? 'border-[#7F1D1D] bg-[rgba(239,68,68,0.10)] text-[#F87171]'
                        : 'border-[#27272A] bg-[#111113] text-[#FAFAFA]'
                    }`}
                  >
                    {acc} {idx === 0 ? '(Origin)' : ''}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#71717A]" strokeWidth={1.5} />
                </div>
              ))}
              <span className="rounded-md border border-[#7F1D1D] bg-[rgba(239,68,68,0.10)] px-2.5 py-1 text-xs font-mono text-[#F87171]">
                {cycle.endAccount} (Return)
              </span>
            </div>

            {/* Hop-by-hop table */}
            {cycle.hops.length > 0 && (
              <div className="rounded-md border border-[#27272A] bg-[#09090B] divide-y divide-[#27272A]">
                {cycle.hops.map((hop, idx) => (
                  <div
                    key={hop.transaction_id}
                    className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-[#71717A]">#{idx + 1}</span>
                      <span className="text-[#FAFAFA]">{hop.transaction_id}</span>
                      <span className="text-[#A1A1AA]">
                        {hop.source_account} → {hop.destination_account}
                      </span>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="text-[#71717A]">{new Date(hop.timestamp).toLocaleString()}</span>
                      <span className="text-[#FAFAFA] font-semibold">{formatCurrencyINR(hop.amount)}</span>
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
