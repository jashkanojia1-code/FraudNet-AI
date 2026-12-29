import { Network, Printer, X } from 'lucide-react';
import { formatCurrencyINR } from '../../data/dashboardMetrics';
import { openPrintableAccountReport } from '../../data/reportExporter';
import RiskBadge from '../ui/RiskBadge';

const STATUS_OPTIONS = [
  'Pending Review',
  'Under Investigation',
  'Escalated',
  'Cleared',
];

export default function AccountInvestigationModal({
  profile,
  caseEntry,
  investigator,
  dataMode,
  onUpdateCase,
  onOpenNetwork,
  onClose,
}) {
  if (!profile) return null;

  const currentStatus = caseEntry?.status || 'Pending Review';
  const currentNotes = caseEntry?.notes || '';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="motion-enter w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">Case Dossier</p>
            <div className="flex items-center gap-2.5 mt-0.5">
              <h2 className="text-base font-semibold font-mono text-[var(--text-primary)]">{profile.accountId}</h2>
              <RiskBadge severity={profile.riskCategory} />
              <span className="text-xs font-mono tabular-nums text-[var(--text-secondary)]">
                {profile.overallScore}/100
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="motion-press rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            aria-label="Close dossier"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5">
            <span className="text-[var(--text-muted)]">Inflow ({profile.incomingCount})</span>
            <p className="font-mono tabular-nums font-semibold text-[var(--text-primary)] mt-0.5">
              {formatCurrencyINR(profile.incomingAmount)}
            </p>
          </div>
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5">
            <span className="text-[var(--text-muted)]">Outflow ({profile.outgoingCount})</span>
            <p className="font-mono tabular-nums font-semibold text-[var(--text-primary)] mt-0.5">
              {formatCurrencyINR(profile.outgoingAmount)}
            </p>
          </div>
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5">
            <span className="text-[var(--text-muted)]">Patterns</span>
            <p className="font-mono tabular-nums font-semibold text-[var(--text-primary)] mt-0.5">
              {profile.patterns.length}
            </p>
          </div>
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5">
            <span className="text-[var(--text-muted)]">Connected</span>
            <p className="font-mono tabular-nums font-semibold text-[var(--text-primary)] mt-0.5">
              {profile.connectedAccounts.length}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1">
            <label htmlFor="case-status" className="text-xs font-medium text-[var(--text-secondary)]">
              Investigation Status
            </label>
            <select
              id="case-status"
              value={currentStatus}
              onChange={(e) =>
                onUpdateCase(profile.accountId, { ...caseEntry, status: e.target.value })
              }
              className="w-full h-[36px] rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[#3B82F6]"
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2 space-y-1">
            <label htmlFor="case-notes" className="text-xs font-medium text-[var(--text-secondary)]">
              Investigator Notes
            </label>
            <textarea
              id="case-notes"
              rows={2}
              value={currentNotes}
              onChange={(e) =>
                onUpdateCase(profile.accountId, { ...caseEntry, notes: e.target.value })
              }
              placeholder="Document evidence review, counterparty rationale, or escalation decision..."
              className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[#3B82F6]"
            />
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium text-[var(--text-secondary)]">Flagged Pattern Evidence</p>
          {profile.suspiciousPaths.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">No suspicious patterns linked to this account.</p>
          ) : (
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] divide-y divide-[var(--border-subtle)]">
              {profile.suspiciousPaths.map((p, i) => (
                <div key={i} className="p-3 space-y-1 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[var(--text-primary)]">{p.patternType}</span>
                    <RiskBadge severity={p.severity} />
                  </div>
                  <p className="text-[var(--text-secondary)]">{p.explanation}</p>
                  <p className="text-[11px] font-mono text-[var(--text-muted)]">
                    Transactions: {p.transactionIds.join(', ')}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onOpenNetwork}
            className="motion-press inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-hover)] cursor-pointer"
          >
            <Network className="w-3.5 h-3.5" strokeWidth={1.5} />
            Explore in Network Graph
          </button>

          <button
            type="button"
            onClick={() => openPrintableAccountReport(profile, caseEntry, investigator, dataMode)}
            className="motion-press inline-flex items-center gap-1.5 rounded-md border border-[var(--accent-bg)] bg-[var(--accent-bg)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-fg)] hover:opacity-90 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" strokeWidth={1.5} />
            Print / Save PDF Report
          </button>
        </div>
      </div>
    </div>
  );
}
