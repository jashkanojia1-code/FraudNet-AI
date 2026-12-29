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
      accent: 'text-[#A1A1AA]',
    },
    {
      label: 'Suspicious Transactions',
      value: kpis.suspiciousTransactions.toLocaleString(),
      sub:
        kpis.totalTransactions > 0
          ? `${Math.round((kpis.suspiciousTransactions / kpis.totalTransactions) * 100)}% of total volume`
          : '0% of total volume',
      icon: AlertTriangle,
      accent: 'text-[#FB923C]',
    },
    {
      label: 'High-Risk Accounts',
      value: kpis.highRiskAccounts.toLocaleString(),
      sub: 'High + Critical risk tiers',
      icon: ShieldAlert,
      accent: 'text-[#F87171]',
    },
    {
      label: 'Potential Mule Networks',
      value: kpis.potentialMuleNetworks.toLocaleString(),
      sub: `${alerts.length} pattern alerts`,
      icon: Network,
      accent: 'text-[#FACC15]',
    },
    {
      label: 'Suspicious Amount',
      value: formatCurrencyINR(kpis.suspiciousAmount),
      sub: 'Flagged transfer value',
      icon: IndianRupee,
      accent: 'text-[#FAFAFA]',
    },
  ];

  return (
    <div className="p-6 space-y-5 max-w-[1440px] mx-auto">
      {statusError && (
        <ErrorBanner title="Detection Notice" message={statusError} onDismiss={onDismissError} />
      )}

      {loading && (
        <div className="rounded-md border border-[#27272A] bg-[#111113] p-4 space-y-3">
          <div className="flex items-center gap-3">
            <GhostLoader />
            <div>
              <p className="text-xs font-medium text-[#FAFAFA]">Updating dashboard analytics...</p>
              <p className="text-[11px] text-[#71717A]">Recomputing network risk and pattern metrics</p>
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
              className="rounded-md border border-[#FAFAFA] bg-[#FAFAFA] px-3.5 py-1.5 text-xs font-semibold text-[#09090B] hover:bg-[#E4E4E7] cursor-pointer"
            >
              Upload CSV Dataset
            </button>
          }
        />
      ) : (
        <>
          {/* 5 KPI Strip */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {kpiCards.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.label}
                  className="rounded-md border border-[#27272A] bg-[#111113] p-4 flex flex-col justify-between gap-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#A1A1AA]">{card.label}</span>
                    <Icon className={`w-4 h-4 ${card.accent}`} strokeWidth={1.5} />
                  </div>
                  <div>
                    <p className="text-xl font-semibold font-mono tabular-nums tracking-tight text-[#FAFAFA]">
                      {card.value}
                    </p>
                    <p className="text-[11px] text-[#71717A] mt-0.5">{card.sub}</p>
                  </div>
                </div>
              );
            })}
          </section>

          {/* Asymmetric Primary Charts Row */}
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2">
              <FraudActivityTimeline data={timeline} />
            </div>
            <div>
              <RiskDistributionChart data={riskDistribution} totalAccounts={totalAccounts} />
            </div>
          </section>

          {/* Pattern Distribution + Suspicious Indicators Table */}
          <section className="grid grid-cols-1 lg:grid-cols-5 gap-4">
            <div className="lg:col-span-2">
              <PatternDistributionChart data={patternDistribution} />
            </div>

            <div className="lg:col-span-3 rounded-md border border-[#27272A] bg-[#111113] flex flex-col overflow-hidden">
              <div className="px-4 py-3 border-b border-[#27272A] flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold tracking-tight text-[#FAFAFA]">
                    Detected Suspicious Indicators
                  </h3>
                  <p className="text-[11px] text-[#71717A]">
                    {dataMode === 'mock'
                      ? 'Illustrative mock alerts — indicators require human review, not proof of fraud'
                      : 'Live detection alerts — indicators require human review, not proof of fraud'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('network')}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#27272A] bg-[#18181B] px-2.5 py-1.5 text-xs font-medium text-[#FAFAFA] hover:bg-[#27272A] transition-colors cursor-pointer shrink-0"
                >
                  Explore Graph
                  <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                </button>
              </div>

              {alerts.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#71717A]">
                  No suspicious patterns flagged for the current dataset.
                </div>
              ) : (
                <div className="divide-y divide-[#27272A] overflow-x-auto">
                  {alerts.map((alert, idx) => (
                    <div
                      key={`${alert.pattern_type}_${idx}`}
                      className="px-4 py-2.5 flex items-center justify-between gap-4 hover:bg-[#18181B] transition-colors min-h-[44px]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <RiskBadge severity={alert.severity} />
                        <div className="min-w-0">
                          <p className="text-xs font-mono text-[#FAFAFA] truncate">{alert.pattern_type}</p>
                          <p className="text-xs text-[#A1A1AA] truncate">{alert.short_explanation}</p>
                        </div>
                      </div>
                      <span className="text-[11px] font-mono tabular-nums text-[#71717A] shrink-0">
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
