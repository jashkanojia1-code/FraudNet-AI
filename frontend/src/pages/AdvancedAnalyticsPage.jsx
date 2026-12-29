import { Activity, ArrowRight, Clock, Cpu, GitBranch, Layers, Network, ShieldAlert, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import AnalyticsFilterBar from '../components/analytics/AnalyticsFilterBar';
import BehavioralAnalyticsTab from '../components/analytics/behavioral/BehavioralAnalyticsTab';
import ModelPerformanceTab from '../components/analytics/model/ModelPerformanceTab';
import CentralityAnalysisView from '../components/analytics/network/CentralityAnalysisView';
import CommunityDensityView from '../components/analytics/network/CommunityDensityView';
import CommunityGraphView from '../components/analytics/network/CommunityGraphView';
import TemporalNetworkView from '../components/analytics/network/TemporalNetworkView';
import RiskIntelligenceTab from '../components/analytics/risk/RiskIntelligenceTab';
import AccountInspector from '../components/graph/AccountInspector';
import {
  buildCentralityMetrics,
  buildCommunityAnalysis,
  buildTemporalSlices,
  filterTransactionsForAnalytics,
} from '../data/networkIntelligenceBuilder';

const MAIN_TABS = [
  { id: 'network_intel', label: 'Network Intelligence', icon: Network },
  { id: 'behavioral', label: 'Behavioral Analytics', icon: Activity },
  { id: 'risk_intel', label: 'Risk Intelligence', icon: ShieldAlert },
  { id: 'model_perf', label: 'Model Performance', icon: Cpu },
];

const NETWORK_SUBTABS = [
  { id: 'community', label: 'Community Detection', icon: Network },
  { id: 'centrality', label: 'Centrality Analysis', icon: GitBranch },
  { id: 'temporal', label: 'Temporal Network', icon: Clock },
  { id: 'density', label: 'Density & Community Risk', icon: Layers },
];

const INITIAL_FILTERS = {
  accountId: '',
  riskLevel: 'all',
  patternType: 'all',
  startDate: '',
  endDate: '',
  minAmount: '',
  maxAmount: '',
};

export default function AdvancedAnalyticsPage({ transactions, detection, dataMode, onNavigate }) {
  const [mainTab, setMainTab] = useState('network_intel');
  const [networkSubTab, setNetworkSubTab] = useState('community');
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [inspectedAccountId, setInspectedAccountId] = useState(null);

  const filteredTransactions = useMemo(
    () => filterTransactionsForAnalytics(transactions, detection, filters),
    [transactions, detection, filters]
  );

  const { communities, accountToCommunity, accountStats } = useMemo(
    () => buildCommunityAnalysis(filteredTransactions, detection),
    [filteredTransactions, detection]
  );

  const centralityRows = useMemo(
    () => buildCentralityMetrics(filteredTransactions, detection, accountToCommunity),
    [filteredTransactions, detection, accountToCommunity]
  );

  const temporalSlices = useMemo(
    () => buildTemporalSlices(filteredTransactions),
    [filteredTransactions]
  );

  const inspectedAccount = inspectedAccountId ? accountStats.get(inspectedAccountId) || null : null;

  return (
    <div className="p-6 space-y-4 max-w-[1440px] mx-auto">
      <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1 gap-1">
          {MAIN_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = mainTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMainTab(tab.id)}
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

        <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
          <span>{filteredTransactions.length} filtered txns</span>
          <span>·</span>
          <span>{dataMode === 'mock' ? 'Illustrative Mock' : 'Live Dataset'}</span>
        </div>
      </div>

      <AnalyticsFilterBar
        filters={filters}
        onChange={setFilters}
        onReset={() => setFilters(INITIAL_FILTERS)}
      />

      {mainTab === 'network_intel' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex flex-wrap rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 gap-1">
              {NETWORK_SUBTABS.map((sub) => {
                const Icon = sub.icon;
                const active = networkSubTab === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setNetworkSubTab(sub.id)}
                    className={`motion-press inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                      active
                        ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-subtle)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" strokeWidth={1.5} />
                    {sub.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => onNavigate('network')}
              className="group motion-press inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-hover)] cursor-pointer"
            >
              Open Sankey &amp; Cycle Views
              <ArrowRight
                className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
                strokeWidth={1.5}
              />
            </button>
          </div>

          {networkSubTab === 'community' && (
            <CommunityGraphView
              transactions={filteredTransactions}
              communities={communities}
              accountToCommunity={accountToCommunity}
              accountStats={accountStats}
              onSelectAccount={setInspectedAccountId}
            />
          )}

          {networkSubTab === 'centrality' && (
            <CentralityAnalysisView
              rows={centralityRows}
              onSelectAccount={setInspectedAccountId}
            />
          )}

          {networkSubTab === 'temporal' && <TemporalNetworkView slices={temporalSlices} />}

          {networkSubTab === 'density' && <CommunityDensityView communities={communities} />}
        </div>
      )}

      {mainTab === 'behavioral' && (
        <BehavioralAnalyticsTab
          transactions={filteredTransactions}
          detection={detection}
          accountFilter={filters.accountId}
        />
      )}

      {mainTab === 'risk_intel' && (
        <RiskIntelligenceTab
          transactions={filteredTransactions}
          detection={detection}
          centralityRows={centralityRows}
          communities={communities}
          onOpenExplorer={() => onNavigate('network')}
        />
      )}

      {mainTab === 'model_perf' && <ModelPerformanceTab />}

      {inspectedAccount && (
        <div
          className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4"
          onClick={() => setInspectedAccountId(null)}
        >
          <div className="w-full max-w-lg relative" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setInspectedAccountId(null)}
              className="motion-press absolute top-3 right-3 z-10 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              aria-label="Close account inspector"
            >
              <X className="w-4 h-4" strokeWidth={1.5} />
            </button>
            <AccountInspector
              account={inspectedAccount}
              selectedEdge={null}
              onSelectAccount={setInspectedAccountId}
            />
          </div>
        </div>
      )}
    </div>
  );
}
