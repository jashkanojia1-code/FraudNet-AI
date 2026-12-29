import { GitMerge, Network, RefreshCw, RotateCcw } from 'lucide-react';
import { useMemo, useState } from 'react';
import SankeyFlowChart from '../components/charts/SankeyFlowChart';
import CoolInput from '../components/CoolInput';
import AccountInspector from '../components/graph/AccountInspector';
import CircularCycleView from '../components/graph/CircularCycleView';
import NetworkGraph from '../components/graph/NetworkGraph';
import ToggleSwitch from '../components/ToggleSwitch';
import { EmptyState } from '../components/ui/StateViews';
import {
  buildCircularCycles,
  buildCytoscapeElements,
  buildSankeyData,
} from '../data/networkGraphBuilder';

const SUB_TABS = [
  { id: 'graph', label: 'Network Graph', icon: Network },
  { id: 'cycles', label: 'Circular Cycles', icon: RefreshCw },
  { id: 'sankey', label: 'Sankey Money Flow', icon: GitMerge },
];

export default function NetworkExplorerPage({ transactions, detection }) {
  const [subTab, setSubTab] = useState('graph');
  const [searchQuery, setSearchQuery] = useState('');
  const [riskFilter, setRiskFilter] = useState('all');
  const [minAmount, setMinAmount] = useState(0);
  const [suspiciousOnly, setSuspiciousOnly] = useState(false);

  const [selectedAccountId, setSelectedAccountId] = useState(null);
  const [selectedEdge, setSelectedEdge] = useState(null);
  const [activeCycle, setActiveCycle] = useState(null);

  const { nodes, edges, accountStats } = useMemo(
    () =>
      buildCytoscapeElements(transactions, detection, {
        riskFilter,
        minAmount: Number(minAmount) || 0,
        searchQuery,
        suspiciousOnly,
      }),
    [transactions, detection, riskFilter, minAmount, searchQuery, suspiciousOnly]
  );

  const cycles = useMemo(
    () => buildCircularCycles(transactions, detection),
    [transactions, detection]
  );

  const sankey = useMemo(
    () => buildSankeyData(transactions, detection),
    [transactions, detection]
  );

  const selectedAccount = selectedAccountId ? accountStats.get(selectedAccountId) || null : null;

  function handleResetAll() {
    setSearchQuery('');
    setRiskFilter('all');
    setMinAmount(0);
    setSuspiciousOnly(false);
    setSelectedAccountId(null);
    setSelectedEdge(null);
    setActiveCycle(null);
  }

  function handleSelectAccount(accountId) {
    setActiveCycle(null);
    setSelectedEdge(null);
    setSelectedAccountId(accountId);
  }

  function handleSelectEdge(edgeData) {
    setActiveCycle(null);
    setSelectedAccountId(null);
    setSelectedEdge(edgeData);
  }

  function handleHighlightCycle(cycle) {
    setActiveCycle(cycle);
    if (cycle) {
      setSelectedAccountId(null);
      setSelectedEdge(null);
      setSubTab('graph');
    }
  }

  return (
    <div className="p-6 space-y-4 max-w-[1440px] mx-auto">
      <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1 gap-1">
            {SUB_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = subTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSubTab(tab.id)}
                  className={`motion-press inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium cursor-pointer ${
                    active
                      ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-subtle)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" strokeWidth={1.5} />
                  {tab.label}
                  {tab.id === 'cycles' && (
                    <span className="font-mono tabular-nums text-[10px] text-[var(--text-muted)]">
                      ({cycles.length})
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleResetAll}
            className="motion-press inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-hover)] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} />
            Reset Filters
          </button>
        </div>

        {subTab === 'graph' && (
          <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-wrap items-end gap-4">
            <CoolInput
              label="Search Account ID"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="e.g. ACC_101"
            />

            <div className="flex flex-col gap-1">
              <label htmlFor="risk-filter" className="text-xs font-medium text-[var(--text-secondary)]">
                Risk Level
              </label>
              <select
                id="risk-filter"
                value={riskFilter}
                onChange={(e) => setRiskFilter(e.target.value)}
                className="h-[34px] rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[#3B82F6]"
              >
                <option value="all">All Risk Tiers</option>
                <option value="high_critical">High + Critical</option>
                <option value="critical">Critical Only</option>
                <option value="high">High Only</option>
                <option value="medium">Medium Only</option>
                <option value="normal">Normal Only</option>
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="min-amt" className="text-xs font-medium text-[var(--text-secondary)]">
                Min Amount (INR)
              </label>
              <input
                id="min-amt"
                type="number"
                min={0}
                step={1000}
                value={minAmount}
                onChange={(e) => setMinAmount(e.target.value)}
                className="h-[34px] w-32 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs font-mono tabular-nums text-[var(--text-primary)] focus:outline-none focus:border-[#3B82F6]"
              />
            </div>

            <div className="pb-1.5">
              <ToggleSwitch
                checked={suspiciousOnly}
                onChange={setSuspiciousOnly}
                label="Isolate suspicious clusters"
              />
            </div>
          </div>
        )}
      </div>

      {subTab === 'graph' && (
        nodes.length === 0 ? (
          <EmptyState
            icon={Network}
            title="No matching accounts or transactions"
            description="Adjust your search query, minimum amount, or risk filter to view nodes in the transaction network."
            action={
              <button
                type="button"
                onClick={handleResetAll}
                className="motion-press rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-hover)] cursor-pointer"
              >
                Reset Graph Filters
              </button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-8">
              <NetworkGraph
                nodes={nodes}
                edges={edges}
                selectedAccountId={selectedAccountId}
                selectedEdgeId={selectedEdge?.id || null}
                highlightedAccountIds={activeCycle?.accounts || null}
                onSelectAccount={handleSelectAccount}
                onSelectEdge={handleSelectEdge}
                onResetSelection={() => {
                  setSelectedAccountId(null);
                  setSelectedEdge(null);
                  setActiveCycle(null);
                }}
              />
            </div>
            <div className="lg:col-span-4">
              <AccountInspector
                account={selectedAccount}
                selectedEdge={selectedEdge}
                onSelectAccount={handleSelectAccount}
              />
            </div>
          </div>
        )
      )}

      {subTab === 'cycles' && (
        <CircularCycleView
          cycles={cycles}
          activeCycleId={activeCycle?.id || null}
          onHighlightCycle={handleHighlightCycle}
        />
      )}

      {subTab === 'sankey' && (
        <SankeyFlowChart nodes={sankey.nodes} links={sankey.links} />
      )}
    </div>
  );
}
