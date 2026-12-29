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
      <div className="motion-drawer rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-4 h-full">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">Selected Transaction</p>
            <h3 className="text-sm font-semibold font-mono text-[var(--text-primary)] mt-0.5">{selectedEdge.id}</h3>
          </div>
          <RiskBadge severity={selectedEdge.severity || 'normal'} />
        </div>

        <div className="space-y-2.5 text-xs">
          <div className="flex justify-between py-1.5 border-b border-[var(--border-subtle)]">
            <span className="text-[var(--text-secondary)]">Source Account</span>
            <button
              type="button"
              onClick={() => onSelectAccount(selectedEdge.source)}
              className="font-mono text-[var(--text-primary)] hover:text-[#3B82F6] cursor-pointer"
            >
              {selectedEdge.source}
            </button>
          </div>
          <div className="flex justify-between py-1.5 border-b border-[var(--border-subtle)]">
            <span className="text-[var(--text-secondary)]">Destination Account</span>
            <button
              type="button"
              onClick={() => onSelectAccount(selectedEdge.target)}
              className="font-mono text-[var(--text-primary)] hover:text-[#3B82F6] cursor-pointer"
            >
              {selectedEdge.target}
            </button>
          </div>
          <div className="flex justify-between py-1.5 border-b border-[var(--border-subtle)]">
            <span className="text-[var(--text-secondary)]">Amount</span>
            <span className="font-mono tabular-nums font-semibold text-[var(--text-primary)]">
              {formatCurrencyINR(selectedEdge.amount)}
            </span>
          </div>
          <div className="flex justify-between py-1.5 border-b border-[var(--border-subtle)]">
            <span className="text-[var(--text-secondary)]">Timestamp</span>
            <span className="font-mono tabular-nums text-[var(--text-secondary)]">
              {new Date(selectedEdge.timestamp).toLocaleString()}
            </span>
          </div>
          {selectedEdge.patternType && (
            <div className="flex justify-between py-1.5">
              <span className="text-[var(--text-secondary)]">Flagged Pattern</span>
              <span className="font-mono" style={{ color: 'var(--risk-high-text)' }}>
                {selectedEdge.patternType}
              </span>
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
    <div
      key={account.accountId}
      className="motion-drawer rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-4 h-full overflow-y-auto max-h-[560px]"
    >
      <div className="flex items-start justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
        <div>
          <p className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">Account Inspector</p>
          <h3 className="text-base font-semibold font-mono text-[var(--text-primary)] mt-0.5">{account.accountId}</h3>
        </div>
        <div className="text-right space-y-1">
          <RiskBadge severity={account.riskCategory} />
          <p className="text-[11px] font-mono tabular-nums text-[var(--text-secondary)]">
            Score: <span className="text-[var(--text-primary)] font-semibold">{account.riskScore}</span>/100
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5">
          <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
            <ArrowDownLeft className="w-3.5 h-3.5 text-[#3B82F6]" strokeWidth={1.5} />
            Incoming ({account.incomingCount})
          </div>
          <p className="text-sm font-semibold font-mono tabular-nums text-[var(--text-primary)] mt-1">
            {formatCurrencyINR(account.incomingAmount)}
          </p>
        </div>

        <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5">
          <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
            <ArrowUpRight className="w-3.5 h-3.5" style={{ color: 'var(--risk-high-text)' }} strokeWidth={1.5} />
            Outgoing ({account.outgoingCount})
          </div>
          <p className="text-sm font-semibold font-mono tabular-nums text-[var(--text-primary)] mt-1">
            {formatCurrencyINR(account.outgoingAmount)}
          </p>
        </div>
      </div>

      <div className="space-y-1.5">
        <p className="text-xs font-medium text-[var(--text-secondary)] flex items-center gap-1.5">
          <GitBranch className="w-3.5 h-3.5" strokeWidth={1.5} />
          Detected Patterns ({account.patterns.length})
        </p>
        {account.patterns.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">No suspicious patterns linked to this account.</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {account.patterns.map((pat) => (
              <span
                key={pat}
                className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 text-[11px] font-mono text-[var(--text-primary)]"
              >
                {pat}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-1.5">
        <p className="text-xs font-medium text-[var(--text-secondary)]">
          Connected Accounts ({account.connectedAccounts.length})
        </p>
        <div className="flex flex-wrap gap-1.5">
          {account.connectedAccounts.map((peer) => (
            <button
              key={peer}
              type="button"
              onClick={() => onSelectAccount(peer)}
              className="motion-press rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1 text-[11px] font-mono text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-hover)] cursor-pointer"
            >
              {peer}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
        <p className="text-xs font-medium text-[var(--text-secondary)]">
          Transaction History ({account.transactions.length})
        </p>
        <div className="divide-y divide-[var(--border-subtle)] rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
          {account.transactions.map((tx) => (
            <div key={tx.transaction_id} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <p className="font-mono text-[var(--text-primary)] truncate">
                  {tx.transaction_id} · {tx.direction === 'outgoing' ? `→ ${tx.destination_account}` : `← ${tx.source_account}`}
                </p>
                <p className="text-[11px] font-mono text-[var(--text-muted)]">
                  {new Date(tx.timestamp).toLocaleString()}
                </p>
              </div>
              <span className="font-mono tabular-nums font-medium text-[var(--text-primary)] shrink-0">
                {formatCurrencyINR(tx.amount)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
