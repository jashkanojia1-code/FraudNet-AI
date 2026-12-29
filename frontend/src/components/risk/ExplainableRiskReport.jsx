import { Cpu, FileText, ShieldAlert, UserCheck } from 'lucide-react';
import { formatCurrencyINR } from '../../data/dashboardMetrics';
import RiskBadge from '../ui/RiskBadge';

export default function ExplainableRiskReport({ profile, dataMode, onSelectAccount }) {
  if (!profile) return null;

  return (
    <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-4">
      <div className="flex items-start justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
        <div>
          <p className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">Explainable Risk Report</p>
          <h3 className="text-base font-semibold font-mono text-[var(--text-primary)] mt-0.5">{profile.accountId}</h3>
        </div>
        <div className="text-right space-y-1">
          <RiskBadge severity={profile.riskCategory} />
          <p className="text-xs font-mono tabular-nums text-[var(--text-secondary)]">
            Score: <span className="text-[var(--text-primary)] font-semibold">{profile.overallScore}</span>/100
          </p>
        </div>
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
            {profile.connectedAccounts.length} peers
          </p>
        </div>
      </div>

      <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
          <ShieldAlert className="w-3.5 h-3.5" style={{ color: 'var(--risk-high-text)' }} strokeWidth={1.5} />
          Rule-Based Graph &amp; Temporal Indicators
        </div>
        {profile.suspiciousPaths.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">
            No rule-based fraud patterns triggered for this account.
          </p>
        ) : (
          <div className="space-y-2">
            {profile.suspiciousPaths.map((path, i) => (
              <div
                key={i}
                className="text-xs border-l-2 pl-2.5 space-y-0.5"
                style={{ borderColor: 'var(--risk-high-border)' }}
              >
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[var(--text-primary)]">{path.patternType}</span>
                  <RiskBadge severity={path.severity} />
                </div>
                <p className="text-[var(--text-secondary)]">{path.explanation}</p>
                <p className="text-[11px] font-mono text-[var(--text-muted)]">
                  Txns: {path.transactionIds.join(', ')}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 space-y-1">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
          <Cpu className="w-3.5 h-3.5 text-[#3B82F6]" strokeWidth={1.5} />
          Model-Generated Explanation
        </div>
        <p className="text-xs text-[var(--text-muted)]">
          {dataMode === 'mock'
            ? 'No ML model output attached in mock mode. Displayed score reflects deterministic rule-based weights only.'
            : 'Backend ML anomaly explanation not returned by current detection endpoint; assessment relies on deterministic graph rules.'}
        </p>
      </div>

      <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 space-y-1.5">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
          <UserCheck className="w-3.5 h-3.5 text-[var(--text-secondary)]" strokeWidth={1.5} />
          Investigator Conclusion
        </div>
        <p className="text-xs text-[var(--text-secondary)]">
          Status: <span className="font-mono text-[var(--text-primary)]">Pending Human Review</span>. Automated pattern flags are investigative leads, not proof of financial fraud.
        </p>
      </div>

      <div className="space-y-1.5">
        <p className="text-xs font-medium text-[var(--text-secondary)] flex items-center gap-1.5">
          <FileText className="w-3.5 h-3.5" strokeWidth={1.5} />
          Connected Counterparties
        </p>
        <div className="flex flex-wrap gap-1.5">
          {profile.connectedAccounts.map((peer) => (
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
    </div>
  );
}
