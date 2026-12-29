import { Cpu, FileText, ShieldAlert, UserCheck } from 'lucide-react';
import { formatCurrencyINR } from '../../data/dashboardMetrics';
import RiskBadge from '../ui/RiskBadge';

export default function ExplainableRiskReport({ profile, dataMode, onSelectAccount }) {
  if (!profile) return null;

  return (
    <div className="rounded-md border border-[#27272A] bg-[#111113] p-4 space-y-4">
      <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#27272A]">
        <div>
          <p className="text-[11px] uppercase tracking-wider text-[#71717A]">Explainable Risk Report</p>
          <h3 className="text-base font-semibold font-mono text-[#FAFAFA] mt-0.5">{profile.accountId}</h3>
        </div>
        <div className="text-right space-y-1">
          <RiskBadge severity={profile.riskCategory} />
          <p className="text-xs font-mono tabular-nums text-[#A1A1AA]">
            Score: <span className="text-[#FAFAFA] font-semibold">{profile.overallScore}</span>/100
          </p>
        </div>
      </div>

      {/* Transaction Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
        <div className="rounded-md border border-[#27272A] bg-[#09090B] p-2.5">
          <span className="text-[#71717A]">Inflow ({profile.incomingCount})</span>
          <p className="font-mono tabular-nums font-semibold text-[#FAFAFA] mt-0.5">
            {formatCurrencyINR(profile.incomingAmount)}
          </p>
        </div>
        <div className="rounded-md border border-[#27272A] bg-[#09090B] p-2.5">
          <span className="text-[#71717A]">Outflow ({profile.outgoingCount})</span>
          <p className="font-mono tabular-nums font-semibold text-[#FAFAFA] mt-0.5">
            {formatCurrencyINR(profile.outgoingAmount)}
          </p>
        </div>
        <div className="rounded-md border border-[#27272A] bg-[#09090B] p-2.5">
          <span className="text-[#71717A]">Patterns</span>
          <p className="font-mono tabular-nums font-semibold text-[#FAFAFA] mt-0.5">
            {profile.patterns.length}
          </p>
        </div>
        <div className="rounded-md border border-[#27272A] bg-[#09090B] p-2.5">
          <span className="text-[#71717A]">Connected</span>
          <p className="font-mono tabular-nums font-semibold text-[#FAFAFA] mt-0.5">
            {profile.connectedAccounts.length} peers
          </p>
        </div>
      </div>

      {/* 1. Rule-Based Indicators */}
      <div className="rounded-md border border-[#27272A] bg-[#09090B] p-3 space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#FAFAFA]">
          <ShieldAlert className="w-3.5 h-3.5 text-[#FB923C]" strokeWidth={1.5} />
          Rule-Based Graph &amp; Temporal Indicators
        </div>
        {profile.suspiciousPaths.length === 0 ? (
          <p className="text-xs text-[#71717A]">
            No rule-based fraud patterns triggered for this account.
          </p>
        ) : (
          <div className="space-y-2">
            {profile.suspiciousPaths.map((path, i) => (
              <div key={i} className="text-xs border-l-2 border-[#7C2D12] pl-2.5 space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[#FAFAFA]">{path.patternType}</span>
                  <RiskBadge severity={path.severity} />
                </div>
                <p className="text-[#A1A1AA]">{path.explanation}</p>
                <p className="text-[11px] font-mono text-[#71717A]">
                  Txns: {path.transactionIds.join(', ')}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 2. Model-Generated Signal */}
      <div className="rounded-md border border-[#27272A] bg-[#09090B] p-3 space-y-1">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#FAFAFA]">
          <Cpu className="w-3.5 h-3.5 text-[#3B82F6]" strokeWidth={1.5} />
          Model-Generated Explanation
        </div>
        <p className="text-xs text-[#71717A]">
          {dataMode === 'mock'
            ? 'No ML model output attached in mock mode. Displayed score reflects deterministic rule-based weights only.'
            : 'Backend ML anomaly explanation not returned by current detection endpoint; assessment relies on deterministic graph rules.'}
        </p>
      </div>

      {/* 3. Investigator Conclusion */}
      <div className="rounded-md border border-[#27272A] bg-[#09090B] p-3 space-y-1.5">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#FAFAFA]">
          <UserCheck className="w-3.5 h-3.5 text-[#A1A1AA]" strokeWidth={1.5} />
          Investigator Conclusion
        </div>
        <p className="text-xs text-[#A1A1AA]">
          Status: <span className="font-mono text-[#FAFAFA]">Pending Human Review</span>. Automated pattern flags are investigative leads, not proof of financial fraud.
        </p>
      </div>

      {/* Connected Accounts */}
      <div className="space-y-1.5">
        <p className="text-xs font-medium text-[#A1A1AA] flex items-center gap-1.5">
          <FileText className="w-3.5 h-3.5" strokeWidth={1.5} />
          Connected Counterparties
        </p>
        <div className="flex flex-wrap gap-1.5">
          {profile.connectedAccounts.map((peer) => (
            <button
              key={peer}
              type="button"
              onClick={() => onSelectAccount(peer)}
              className="rounded-md border border-[#27272A] bg-[#09090B] px-2 py-1 text-[11px] font-mono text-[#A1A1AA] hover:text-[#FAFAFA] cursor-pointer"
            >
              {peer}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
