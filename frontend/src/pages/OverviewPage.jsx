import {
  Activity,
  AlertTriangle,
  ArrowRight,
  IndianRupee,
  Network,
  ShieldAlert,
} from 'lucide-react';
import { useMemo } from 'react';
import FraudActivityTimeline from '../components/charts/FraudActivityTimeline';
import PatternDistributionChart from '../components/charts/PatternDistributionChart';
import RiskDistributionChart from '../components/charts/RiskDistributionChart';
import GhostLoader from '../components/GhostLoader';
import RiskBadge from '../components/ui/RiskBadge';
import { EmptyState, ErrorBanner, SkeletonBlock } from '../components/ui/StateViews';
import { computeOverviewMetrics, formatCurrencyINR } from '../data/dashboardMetrics';

export default function OverviewPage({
  transactions,
  detection,
  dataMode,
  loading,
  statusError,
  onDismissError,
  onNavigate,
}) {
  const metrics = useMemo(
    () => computeOverviewMetrics(transactions, detection),
    [transactions, detection]
  );

  const { kpis, riskDistribution, patternDistribution, timeline, totalAccounts } = metrics;
  const alerts = detection?.alerts || [];

  const kpiCards = [
    {
      label: 'Total Transactions',
      value: kpis.totalTransactions.toLocaleString(),
      sub: `${totalAccounts} unique accounts`,
      icon: Activity,
      color: 'var(--text-secondary)',
    },
    {
      label: 'Suspicious Transactions',
      value: kpis.suspiciousTransactions.toLocaleString(),
      sub:
        kpis.totalTransactions > 0
          ? `${Math.round((kpis.suspiciousTransactions / kpis.totalTransactions) * 100)}% of total volume`
          : '0% of total volume',
      icon: AlertTriangle,
      color: 'var(--risk-high-text)',
    },
    {
      label: 'High-Risk Accounts',
      value: kpis.highRiskAccounts.toLocaleString(),
      sub: 'High + Critical risk tiers',
      icon: ShieldAlert,
      color: 'var(--risk-critical-text)',
    },
    {
      label: 'Potential Mule Networks',
      value: kpis.potentialMuleNetworks.toLocaleString(),
      sub: `${alerts.length} pattern alerts`,
      icon: Network,
      color: 'var(--risk-medium-text)',
    },
    {
      label: 'Suspicious Amount',
      value: formatCurrencyINR(kpis.suspiciousAmount),
      sub: 'Flagged transfer value',
      icon: IndianRupee,
      color: 'var(--text-primary)',
    },
  ];

  return (
    <div className="p-6 space-y-5 max-w-[1440px] mx-auto">
      {statusError && (
        <ErrorBanner title="Detection Notice" message={statusError} onDismiss={onDismissError} />
      )}

      {loading && (
        <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3">
          <div className="flex items-center gap-3">
            <GhostLoader />
            <div>
              <p className="text-xs font-medium text-[var(--text-primary)]">Updating dashboard analytics...</p>
              <p className="text-[11px] text-[var(--text-muted)]">Recomputing network risk and pattern metrics</p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <SkeletonBlock key={i} className="h-20 w-full" />
            ))}
          </div>
        </div>
      )}

      {!loading && kpis.totalTransactions === 0 ? (
        <EmptyState
          title="No transactions loaded"
          description="Upload a populated CSV file or load the illustrative sample dataset to view network KPIs and fraud analytics."
          action={
            <button
              type="button"
              onClick={() => onNavigate('upload')}
              className="motion-press rounded-md border border-[var(--accent-bg)] bg-[var(--accent-bg)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-fg)] hover:opacity-90 cursor-pointer"
            >
              Upload CSV Dataset
            </button>
          }
        />
      ) : (
        <>
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {kpiCards.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.label}
                  className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-hover)] transition-colors p-4 flex flex-col justify-between gap-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[var(--text-secondary)]">{card.label}</span>
                    <Icon className="w-4 h-4" style={{ color: card.color }} strokeWidth={1.5} />
                  </div>
                  <div>
                    <p className="text-xl font-semibold font-mono tabular-nums tracking-tight text-[var(--text-primary)]">
                      {card.value}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5">{card.sub}</p>
                  </div>
                </div>
              );
            })}
          </section>

          <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2">
              <FraudActivityTimeline data={timeline} />
            </div>
            <div>
              <RiskDistributionChart data={riskDistribution} totalAccounts={totalAccounts} />
            </div>
          </section>

          <section className="grid grid-cols-1 lg:grid-cols-5 gap-4">
            <div className="lg:col-span-2">
              <PatternDistributionChart data={patternDistribution} />
            </div>

            <div className="lg:col-span-3 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col overflow-hidden">
              <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold tracking-tight text-[var(--text-primary)]">
                    Detected Suspicious Indicators
                  </h3>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {dataMode === 'mock'
                      ? 'Illustrative mock alerts — indicators require human review, not proof of fraud'
                      : 'Live detection alerts — indicators require human review, not proof of fraud'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('network')}
                  className="group motion-press inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-hover)] cursor-pointer shrink-0"
                >
                  Explore Graph
                  <ArrowRight
                    className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
                    strokeWidth={1.5}
                  />
                </button>
              </div>

              {alerts.length === 0 ? (
                <div className="p-6 text-center text-xs text-[var(--text-muted)]">
                  No suspicious patterns flagged for the current dataset.
                </div>
              ) : (
                <div className="divide-y divide-[var(--border-subtle)] overflow-x-auto">
                  {alerts.map((alert, idx) => (
                    <div
                      key={`${alert.pattern_type}_${idx}`}
                      className="px-4 py-2.5 flex items-center justify-between gap-4 hover:bg-[var(--bg-elevated)] transition-colors min-h-[44px]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <RiskBadge severity={alert.severity} />
                        <div className="min-w-0">
                          <p className="text-xs font-mono text-[var(--text-primary)] truncate">
                            {alert.pattern_type}
                          </p>
                          <p className="text-xs text-[var(--text-secondary)] truncate">
                            {alert.short_explanation}
                          </p>
                        </div>
                      </div>
                      <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)] shrink-0">
                        {(alert.involved_account_ids || []).length} accounts
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
