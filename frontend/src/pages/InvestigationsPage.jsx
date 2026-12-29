import { Download, FileSearch, Layers, Receipt, Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import CoolInput from '../components/CoolInput';
import FancyCheckbox from '../components/FancyCheckbox';
import AccountInvestigationModal from '../components/investigations/AccountInvestigationModal';
import SeverityTabs from '../components/SeverityTabs';
import RiskBadge from '../components/ui/RiskBadge';
import { EmptyState } from '../components/ui/StateViews';
import { formatCurrencyINR } from '../data/dashboardMetrics';
import { exportInvestigationsCSV } from '../data/reportExporter';
import { buildRiskProfiles } from '../data/riskAnalysisBuilder';

const INV_TABS = [
  { id: 'accounts', label: 'Suspicious Accounts', icon: Users },
  { id: 'transactions', label: 'Suspicious Transactions', icon: Receipt },
  { id: 'networks', label: 'Detected Networks', icon: Layers },
];

export default function InvestigationsPage({
  transactions,
  detection,
  investigator,
  dataMode,
  onNavigate,
}) {
  const [activeTab, setActiveTab] = useState('accounts');
  const [severityFilter, setSeverityFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [caseState, setCaseState] = useState({});
  const [activeAccountId, setActiveAccountId] = useState(null);

  const allProfiles = useMemo(
    () => buildRiskProfiles(transactions, detection),
    [transactions, detection]
  );

  const suspiciousProfiles = useMemo(
    () => allProfiles.filter((p) => p.patterns.length > 0 || p.riskCategory !== 'normal'),
    [allProfiles]
  );

  const sevCounts = useMemo(
    () => ({
      all: suspiciousProfiles.length,
      critical: suspiciousProfiles.filter((p) => p.riskCategory === 'critical').length,
      high: suspiciousProfiles.filter((p) => p.riskCategory === 'high').length,
    }),
    [suspiciousProfiles]
  );

  const filteredProfiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return suspiciousProfiles.filter((p) => {
      const matchesSev = severityFilter === 'all' || p.riskCategory === severityFilter;
      const matchesQ = !q || p.accountId.toLowerCase().includes(q);
      return matchesSev && matchesQ;
    });
  }, [suspiciousProfiles, severityFilter, searchQuery]);

  const suspiciousTransactions = useMemo(() => {
    const alerts = detection?.alerts || [];
    const txAlertMap = new Map();
    for (const alert of alerts) {
      for (const txId of alert.supporting_transaction_ids || []) {
        if (!txAlertMap.has(txId)) txAlertMap.set(txId, []);
        txAlertMap.get(txId).push(alert);
      }
    }
    const q = searchQuery.trim().toLowerCase();
    return transactions
      .filter((tx) => txAlertMap.has(tx.transaction_id))
      .filter(
        (tx) =>
          !q ||
          tx.transaction_id.toLowerCase().includes(q) ||
          tx.source_account.toLowerCase().includes(q) ||
          tx.destination_account.toLowerCase().includes(q)
      )
      .map((tx) => {
        const linked = txAlertMap.get(tx.transaction_id);
        return {
          ...tx,
          patterns: linked.map((a) => a.pattern_type),
          severity: linked[0]?.severity || 'medium',
        };
      });
  }, [transactions, detection, searchQuery]);

  const networks = detection?.networks || [];
  const activeProfile = activeAccountId
    ? allProfiles.find((p) => p.accountId === activeAccountId) || null
    : null;

  function updateCase(accountId, nextEntry) {
    setCaseState((prev) => ({ ...prev, [accountId]: nextEntry }));
  }

  return (
    <div className="p-6 space-y-4 max-w-[1440px] mx-auto">
      <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1 gap-1">
            {INV_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`motion-press inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium cursor-pointer ${
                    active
                      ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-subtle)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" strokeWidth={1.5} />
                  {tab.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => exportInvestigationsCSV(suspiciousProfiles, caseState, investigator, dataMode)}
            disabled={suspiciousProfiles.length === 0}
            className="motion-press inline-flex items-center gap-1.5 rounded-md border border-[var(--accent-bg)] bg-[var(--accent-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-fg)] hover:opacity-90 disabled:opacity-40 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" strokeWidth={1.5} />
            Export CSV Report
          </button>
        </div>

        <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-wrap items-end justify-between gap-3">
          <CoolInput
            label="Filter by ID"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Account or TXN ID..."
          />
          {activeTab === 'accounts' && (
            <SeverityTabs value={severityFilter} onChange={setSeverityFilter} counts={sevCounts} />
          )}
        </div>
      </div>

      {activeTab === 'accounts' && (
        filteredProfiles.length === 0 ? (
          <EmptyState
            icon={FileSearch}
            title="No suspicious accounts match current filters"
            description="Adjust the severity filter or search query, or run detection on a populated dataset."
          />
        ) : (
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)] font-medium">
                    <th className="px-4 py-2.5">Account ID</th>
                    <th className="px-4 py-2.5">Risk</th>
                    <th className="px-4 py-2.5">Score</th>
                    <th className="px-4 py-2.5">Patterns</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5">Reviewed</th>
                    <th className="px-4 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {filteredProfiles.map((p) => {
                    const entry = caseState[p.accountId] || {};
                    const status = entry.status || 'Pending Review';
                    return (
                      <tr key={p.accountId} className="hover:bg-[var(--bg-elevated)] transition-colors h-[44px]">
                        <td className="px-4 py-2 font-mono font-semibold text-[var(--text-primary)]">
                          {p.accountId}
                        </td>
                        <td className="px-4 py-2">
                          <RiskBadge severity={p.riskCategory} />
                        </td>
                        <td className="px-4 py-2 font-mono tabular-nums text-[var(--text-primary)]">
                          {p.overallScore}/100
                        </td>
                        <td className="px-4 py-2 font-mono text-[var(--text-secondary)]">
                          {p.patterns.join(', ')}
                        </td>
                        <td className="px-4 py-2 text-[var(--text-secondary)]">{status}</td>
                        <td className="px-4 py-2">
                          <FancyCheckbox
                            checked={!!entry.reviewed}
                            onChange={(val) =>
                              updateCase(p.accountId, { ...entry, reviewed: val })
                            }
                            label="Done"
                          />
                        </td>
                        <td className="px-4 py-2 text-right">
                          <button
                            type="button"
                            onClick={() => setActiveAccountId(p.accountId)}
                            className="motion-press rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] hover:border-[var(--border-hover)] cursor-pointer"
                          >
                            Investigate
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )
      )}

      {activeTab === 'transactions' && (
        suspiciousTransactions.length === 0 ? (
          <EmptyState
            icon={Receipt}
            title="No suspicious transactions found"
            description="Transactions linked to flagged fraud patterns will appear here."
          />
        ) : (
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)] font-medium">
                    <th className="px-4 py-2.5">TXN ID</th>
                    <th className="px-4 py-2.5">Source → Destination</th>
                    <th className="px-4 py-2.5">Amount</th>
                    <th className="px-4 py-2.5">Timestamp</th>
                    <th className="px-4 py-2.5">Patterns</th>
                    <th className="px-4 py-2.5">Severity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] font-mono tabular-nums">
                  {suspiciousTransactions.map((tx) => (
                    <tr key={tx.transaction_id} className="hover:bg-[var(--bg-elevated)] transition-colors h-[42px]">
                      <td className="px-4 py-2 text-[var(--text-primary)] font-semibold">{tx.transaction_id}</td>
                      <td className="px-4 py-2 text-[var(--text-secondary)]">
                        {tx.source_account} → {tx.destination_account}
                      </td>
                      <td className="px-4 py-2 text-[var(--text-primary)]">{formatCurrencyINR(tx.amount)}</td>
                      <td className="px-4 py-2 text-[var(--text-muted)]">
                        {new Date(tx.timestamp).toLocaleString()}
                      </td>
                      <td className="px-4 py-2 text-[var(--text-secondary)]">{tx.patterns.join(', ')}</td>
                      <td className="px-4 py-2">
                        <RiskBadge severity={tx.severity} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      )}

      {activeTab === 'networks' && (
        networks.length === 0 ? (
          <EmptyState
            icon={Layers}
            title="No coordinated networks detected"
            description="Connected subgraphs of suspicious accounts will appear here after detection runs."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {networks.map((net) => (
              <div
                key={net.network_id}
                className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-hover)] transition-colors p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold font-mono text-[var(--text-primary)]">{net.network_id}</span>
                  <span
                    className="rounded-md border px-2 py-0.5 text-[11px] font-mono tabular-nums"
                    style={{
                      borderColor: 'var(--risk-high-border)',
                      backgroundColor: 'var(--risk-high-bg)',
                      color: 'var(--risk-high-text)',
                    }}
                  >
                    {net.alert_count} alerts
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(net.accounts || []).map((acc) => (
                    <button
                      key={acc}
                      type="button"
                      onClick={() => setActiveAccountId(acc)}
                      className="motion-press rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1 text-[11px] font-mono text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-hover)] cursor-pointer"
                    >
                      {acc}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )
      )}

      <AccountInvestigationModal
        profile={activeProfile}
        caseEntry={activeAccountId ? caseState[activeAccountId] : null}
        investigator={investigator}
        dataMode={dataMode}
        onUpdateCase={updateCase}
        onOpenNetwork={() => {
          setActiveAccountId(null);
          onNavigate('network');
        }}
        onClose={() => setActiveAccountId(null)}
      />
    </div>
  );
}
