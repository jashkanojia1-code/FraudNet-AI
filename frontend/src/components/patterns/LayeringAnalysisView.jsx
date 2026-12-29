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
          className="rounded-md border border-[#27272A] bg-[#111113] p-4 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <RiskBadge severity={chain.severity} />
              <span className="text-sm font-semibold font-mono text-[#FAFAFA]">{chain.id}</span>
              <span className="text-xs font-mono tabular-nums text-[#A1A1AA]">
                {chain.hopCount} hops · Value retention: {chain.retentionPct}%
              </span>
            </div>
            <span className="text-xs text-[#71717A]">{chain.explanation}</span>
          </div>

          {/* Horizontal Chain Flow */}
          <div className="rounded-md border border-[#27272A] bg-[#09090B] p-3.5 overflow-x-auto">
            <div className="flex items-center gap-2 min-w-max">
              <div className="rounded-md border border-[#334155] bg-[#111113] px-3 py-1.5 text-center">
                <p className="text-[10px] uppercase tracking-wider text-[#71717A]">Source</p>
                <p className="text-xs font-mono font-semibold text-[#FAFAFA]">{chain.source}</p>
              </div>

              {chain.hops.map((hop) => (
                <div key={hop.transaction_id} className="flex items-center gap-2">
                  <div className="flex flex-col items-center px-1">
                    <span className="text-[10px] font-mono tabular-nums text-[#FACC15]">
                      {formatCurrencyINR(hop.amount)}
                    </span>
                    <ArrowRight className="w-4 h-4 text-[#71717A]" strokeWidth={1.5} />
                    <span className="text-[10px] font-mono tabular-nums text-[#71717A]">
                      {hop.deltaMinutes > 0 ? `+${hop.deltaMinutes}m` : 't=0'}
                    </span>
                  </div>

                  <div
                    className={`rounded-md border px-3 py-1.5 text-center ${
                      hop.destination_account === chain.destination
                        ? 'border-[#7C2D12] bg-[rgba(249,115,22,0.10)]'
                        : 'border-[#713F12] bg-[rgba(234,179,8,0.08)]'
                    }`}
                  >
                    <p className="text-[10px] uppercase tracking-wider text-[#71717A]">
                      {hop.destination_account === chain.destination ? 'Destination' : 'Intermediary'}
                    </p>
                    <p className="text-xs font-mono font-semibold text-[#FAFAFA]">
                      {hop.destination_account}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Hop Table */}
          <div className="rounded-md border border-[#27272A] bg-[#09090B] divide-y divide-[#27272A]">
            {chain.hops.map((hop) => (
              <div
                key={hop.transaction_id}
                className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums"
              >
                <div className="flex items-center gap-2.5">
                  <span className="text-[#71717A]">Hop {hop.step}</span>
                  <span className="text-[#FAFAFA]">{hop.transaction_id}</span>
                  <span className="text-[#A1A1AA]">
                    {hop.source_account} → {hop.destination_account}
                  </span>
                </div>
                <div className="flex items-center gap-4">
                  <span className="inline-flex items-center gap-1 text-[#71717A]">
                    <Clock className="w-3 h-3" strokeWidth={1.5} />
                    {hop.deltaMinutes > 0 ? `+${hop.deltaMinutes} min` : 'Initial'}
                  </span>
                  <span className="text-[#FAFAFA] font-semibold">{formatCurrencyINR(hop.amount)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
