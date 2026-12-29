import { ArrowDownLeft, ArrowUpRight, GitBranch, Network } from 'lucide-react';
import { formatCurrencyINR } from '../../data/dashboardMetrics';
import RiskBadge from '../ui/RiskBadge';
import { EmptyState } from '../ui/StateViews';

export default function AccountInspector({
  account,
  selectedEdge,
  onSelectAccount,
}) {
  if (selectedEdge && !account) {
    return (
      <div className="rounded-md border border-[#27272A] bg-[#111113] p-4 space-y-4 h-full">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#27272A]">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-[#71717A]">Selected Transaction</p>
            <h3 className="text-sm font-semibold font-mono text-[#FAFAFA] mt-0.5">{selectedEdge.id}</h3>
          </div>
          <RiskBadge severity={selectedEdge.severity || 'normal'} />
        </div>

        <div className="space-y-2.5 text-xs">
          <div className="flex justify-between py-1.5 border-b border-[#27272A]">
            <span className="text-[#A1A1AA]">Source Account</span>
            <button
              type="button"
              onClick={() => onSelectAccount(selectedEdge.source)}
              className="font-mono text-[#FAFAFA] hover:text-[#3B82F6] cursor-pointer"
            >
              {selectedEdge.source}
            </button>
          </div>
          <div className="flex justify-between py-1.5 border-b border-[#27272A]">
            <span className="text-[#A1A1AA]">Destination Account</span>
            <button
              type="button"
              onClick={() => onSelectAccount(selectedEdge.target)}
              className="font-mono text-[#FAFAFA] hover:text-[#3B82F6] cursor-pointer"
            >
              {selectedEdge.target}
            </button>
          </div>
          <div className="flex justify-between py-1.5 border-b border-[#27272A]">
            <span className="text-[#A1A1AA]">Amount</span>
            <span className="font-mono tabular-nums font-semibold text-[#FAFAFA]">
              {formatCurrencyINR(selectedEdge.amount)}
            </span>
          </div>
          <div className="flex justify-between py-1.5 border-b border-[#27272A]">
            <span className="text-[#A1A1AA]">Timestamp</span>
            <span className="font-mono tabular-nums text-[#A1A1AA]">
              {new Date(selectedEdge.timestamp).toLocaleString()}
            </span>
          </div>
          {selectedEdge.patternType && (
            <div className="flex justify-between py-1.5">
              <span className="text-[#A1A1AA]">Flagged Pattern</span>
              <span className="font-mono text-[#FB923C]">{selectedEdge.patternType}</span>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (!account) {
    return (
      <div className="h-full flex items-center">
        <EmptyState
          icon={Network}
          title="Evidence Inspector"
          description="Click any account node or transaction edge in the network graph to inspect risk score, counterparty connections, and transaction history."
        />
      </div>
    );
  }

  return (
    <div className="rounded-md border border-[#27272A] bg-[#111113] p-4 space-y-4 h-full overflow-y-auto max-h-[560px]">
      <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#27272A]">
        <div>
          <p className="text-[11px] uppercase tracking-wider text-[#71717A]">Account Inspector</p>
          <h3 className="text-base font-semibold font-mono text-[#FAFAFA] mt-0.5">{account.accountId}</h3>
        </div>
        <div className="text-right space-y-1">
          <RiskBadge severity={account.riskCategory} />
          <p className="text-[11px] font-mono tabular-nums text-[#A1A1AA]">
            Score: <span className="text-[#FAFAFA] font-semibold">{account.riskScore}</span>/100
          </p>
        </div>
      </div>

      {/* Incoming / Outgoing Stats */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-md border border-[#27272A] bg-[#09090B] p-2.5">
          <div className="flex items-center gap-1.5 text-[11px] text-[#A1A1AA]">
            <ArrowDownLeft className="w-3.5 h-3.5 text-[#3B82F6]" strokeWidth={1.5} />
            Incoming ({account.incomingCount})
          </div>
          <p className="text-sm font-semibold font-mono tabular-nums text-[#FAFAFA] mt-1">
            {formatCurrencyINR(account.incomingAmount)}
          </p>
        </div>

        <div className="rounded-md border border-[#27272A] bg-[#09090B] p-2.5">
          <div className="flex items-center gap-1.5 text-[11px] text-[#A1A1AA]">
            <ArrowUpRight className="w-3.5 h-3.5 text-[#FB923C]" strokeWidth={1.5} />
            Outgoing ({account.outgoingCount})
          </div>
          <p className="text-sm font-semibold font-mono tabular-nums text-[#FAFAFA] mt-1">
            {formatCurrencyINR(account.outgoingAmount)}
          </p>
        </div>
      </div>

      {/* Detected Suspicious Patterns */}
      <div className="space-y-1.5">
        <p className="text-xs font-medium text-[#A1A1AA] flex items-center gap-1.5">
          <GitBranch className="w-3.5 h-3.5" strokeWidth={1.5} />
          Detected Patterns ({account.patterns.length})
        </p>
        {account.patterns.length === 0 ? (
          <p className="text-xs text-[#71717A]">No suspicious patterns linked to this account.</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {account.patterns.map((pat) => (
              <span
                key={pat}
                className="rounded-md border border-[#27272A] bg-[#18181B] px-2 py-0.5 text-[11px] font-mono text-[#FAFAFA]"
              >
                {pat}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Connected Accounts */}
      <div className="space-y-1.5">
        <p className="text-xs font-medium text-[#A1A1AA]">
          Connected Accounts ({account.connectedAccounts.length})
        </p>
        <div className="flex flex-wrap gap-1.5">
          {account.connectedAccounts.map((peer) => (
            <button
              key={peer}
              type="button"
              onClick={() => onSelectAccount(peer)}
              className="rounded-md border border-[#27272A] bg-[#09090B] px-2 py-1 text-[11px] font-mono text-[#A1A1AA] hover:text-[#FAFAFA] hover:border-[#3F3F46] cursor-pointer"
            >
              {peer}
            </button>
          ))}
        </div>
      </div>

      {/* Transaction History */}
      <div className="space-y-2 pt-2 border-t border-[#27272A]">
        <p className="text-xs font-medium text-[#A1A1AA]">
          Transaction History ({account.transactions.length})
        </p>
        <div className="divide-y divide-[#27272A] rounded-md border border-[#27272A] bg-[#09090B]">
          {account.transactions.map((tx) => (
            <div key={tx.transaction_id} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <p className="font-mono text-[#FAFAFA] truncate">
                  {tx.transaction_id} · {tx.direction === 'outgoing' ? `→ ${tx.destination_account}` : `← ${tx.source_account}`}
                </p>
                <p className="text-[11px] font-mono text-[#71717A]">
                  {new Date(tx.timestamp).toLocaleString()}
                </p>
              </div>
              <span className="font-mono tabular-nums font-medium text-[#FAFAFA] shrink-0">
                {formatCurrencyINR(tx.amount)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
