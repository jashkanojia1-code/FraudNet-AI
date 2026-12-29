import { Info, Layers, ListChecks, Share2, Zap } from 'lucide-react';
import { useMemo, useState } from 'react';
import FanInOutHubView from '../components/patterns/FanInOutHubView';
import LayeringAnalysisView from '../components/patterns/LayeringAnalysisView';
import RapidMovementView from '../components/patterns/RapidMovementView';
import RiskBadge from '../components/ui/RiskBadge';
import { EmptyState } from '../components/ui/StateViews';
import {
  buildFanHubs,
  buildLayeringChains,
  buildRapidMovementEvents,
} from '../data/patternAnalysisBuilder';

const PATTERN_TABS = [
  { id: 'summary', label: 'Pattern Summary', icon: ListChecks },
  { id: 'layering', label: 'Layering Analysis', icon: Layers },
  { id: 'fan', label: 'Fan-In / Fan-Out', icon: Share2 },
  { id: 'rapid', label: 'Rapid Movement', icon: Zap },
];

export default function FraudPatternsPage({ transactions, detection, dataMode }) {
  const [activeTab, setActiveTab] = useState('summary');

  const alerts = detection?.alerts || [];
  const chains = useMemo(() => buildLayeringChains(transactions, detection), [transactions, detection]);
  const hubs = useMemo(() => buildFanHubs(transactions, detection), [transactions, detection]);
  const rapidEvents = useMemo(() => buildRapidMovementEvents(transactions), [transactions]);

  return (
    <div className="p-6 space-y-4 max-w-[1440px] mx-auto">
      <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1 gap-1">
          {PATTERN_TABS.map((tab) => {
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

        <div className="flex items-center gap-2 text-[11px] text-[var(--text-secondary)]">
          <Info className="w-3.5 h-3.5 text-[var(--text-muted)]" strokeWidth={1.5} />
          <span>
            Patterns are suspicious indicators for investigation, not automatic proof of fraud.
          </span>
        </div>
      </div>

      {activeTab === 'summary' && (
        alerts.length === 0 ? (
          <EmptyState
            icon={ListChecks}
            title="No fraud patterns detected"
            description="Run detection on a populated dataset to inspect layering, circular transactions, rapid movement, and fan-in/fan-out patterns."
          />
        ) : (
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between">
              <h3 className="text-sm font-semibold tracking-tight text-[var(--text-primary)]">
                Detected Pattern Summary
              </h3>
              <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                {alerts.length} indicators · {dataMode === 'mock' ? 'Illustrative Mock' : 'Live Detection'}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)] font-medium">
                    <th className="px-4 py-2.5">Severity</th>
                    <th className="px-4 py-2.5">Pattern Type</th>
                    <th className="px-4 py-2.5">Time Window</th>
                    <th className="px-4 py-2.5">Affected Accounts</th>
                    <th className="px-4 py-2.5">Transactions</th>
                    <th className="px-4 py-2.5">Indicator Summary</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {alerts.map((alert, idx) => {
                    const tw =
                      typeof alert.time_window === 'object' && alert.time_window !== null
                        ? `${alert.time_window.start || ''} – ${alert.time_window.end || ''}`
                        : alert.time_window || '—';
                    return (
                      <tr
                        key={`${alert.pattern_type}_${idx}`}
                        className="hover:bg-[var(--bg-elevated)] transition-colors h-[44px]"
                      >
                        <td className="px-4 py-2.5">
                          <RiskBadge severity={alert.severity} />
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[var(--text-primary)]">{alert.pattern_type}</td>
                        <td className="px-4 py-2.5 font-mono tabular-nums text-[var(--text-muted)]">{tw}</td>
                        <td className="px-4 py-2.5 font-mono text-[var(--text-secondary)]">
                          {(alert.involved_account_ids || []).join(', ')}
                        </td>
                        <td className="px-4 py-2.5 font-mono tabular-nums text-[var(--text-muted)]">
                          {(alert.supporting_transaction_ids || []).join(', ')}
                        </td>
                        <td className="px-4 py-2.5 text-[var(--text-secondary)]">{alert.short_explanation}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )
      )}

      {activeTab === 'layering' && <LayeringAnalysisView chains={chains} />}
      {activeTab === 'fan' && <FanInOutHubView hubs={hubs} />}
      {activeTab === 'rapid' && <RapidMovementView events={rapidEvents} />}
    </div>
  );
}
