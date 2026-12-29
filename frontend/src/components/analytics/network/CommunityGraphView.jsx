import cytoscape from 'cytoscape';
import { Info, Network } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTheme } from '../../../context/ThemeContext';
import { formatCurrencyINR } from '../../../data/dashboardMetrics';
import RiskBadge from '../../ui/RiskBadge';
import { EmptyState } from '../../ui/StateViews';

function buildCommunityStyle(palette) {
  return [
    {
      selector: 'node',
      style: {
        'background-color': 'data(commColor)',
        'border-width': 2,
        'border-color': palette.borderSubtle,
        label: 'data(label)',
        color: palette.textPrimary,
        'font-family': 'JetBrains Mono, monospace',
        'font-size': '10px',
        'text-valign': 'bottom',
        'text-margin-y': 5,
        width: 'data(size)',
        height: 'data(size)',
      },
    },
    {
      selector: 'node[risk="critical"]',
      style: { 'border-color': palette.riskCritical.text, 'border-width': 2.5 },
    },
    {
      selector: 'node[risk="high"]',
      style: { 'border-color': palette.riskHigh.text, 'border-width': 2.5 },
    },
    {
      selector: 'edge',
      style: {
        width: 1.5,
        'line-color': palette.riskNormal.border,
        'target-arrow-color': palette.riskNormal.border,
        'target-arrow-shape': 'triangle',
        'curve-style': 'bezier',
        opacity: 0.7,
      },
    },
    {
      selector: '.dimmed',
      style: { opacity: 0.25 },
    },
  ];
}

export default function CommunityGraphView({
  transactions,
  communities,
  accountToCommunity,
  accountStats,
  onSelectAccount,
}) {
  const { palette } = useTheme();
  const paletteRef = useRef(palette);

  const [selectedCommId, setSelectedCommId] = useState(null);
  const containerRef = useRef(null);
  const cyRef = useRef(null);

  const elements = useMemo(() => {
    const maxVol = Math.max(
      1,
      ...Array.from(accountStats.values()).map((a) => a.totalVolume || 1)
    );

    const nodes = Array.from(accountStats.entries()).map(([id, stat]) => {
      const comm = accountToCommunity.get(id);
      const size = Math.round(28 + ((stat.totalVolume || 0) / maxVol) * 20);
      return {
        data: {
          id,
          label: id,
          commId: comm?.commId || 'COMM_1',
          commColor: comm?.color || '#3B82F6',
          risk: stat.riskCategory || 'normal',
          size,
        },
      };
    });

    const edges = transactions.map((tx) => ({
      data: {
        id: tx.transaction_id,
        source: tx.source_account,
        target: tx.destination_account,
      },
    }));

    return [...nodes, ...edges];
  }, [transactions, accountStats, accountToCommunity]);

  useEffect(() => {
    if (!containerRef.current || elements.length === 0) return;
    if (cyRef.current) cyRef.current.destroy();

    const cy = cytoscape({
      container: containerRef.current,
      elements,
      style: buildCommunityStyle(paletteRef.current),
      layout: {
        name: accountStats.size <= 14 ? 'cose' : 'circle',
        padding: 36,
        animate: false,
      },
    });

    cy.on('tap', 'node', (evt) => {
      onSelectAccount?.(evt.target.id());
    });

    cyRef.current = cy;
    cy.resize();

    return () => {
      cy.destroy();
      cyRef.current = null;
    };
  }, [elements, accountStats.size, onSelectAccount]);

  useEffect(() => {
    paletteRef.current = palette;
    const cy = cyRef.current;
    if (!cy) return;
    cy.style().fromJson(buildCommunityStyle(palette)).update();
  }, [palette]);

  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.elements().removeClass('dimmed');
    if (!selectedCommId) return;

    cy.nodes().forEach((n) => {
      if (n.data('commId') !== selectedCommId) n.addClass('dimmed');
    });
    cy.edges().forEach((e) => {
      if (
        e.source().data('commId') !== selectedCommId ||
        e.target().data('commId') !== selectedCommId
      ) {
        e.addClass('dimmed');
      }
    });
  }, [selectedCommId]);

  if (communities.length === 0) {
    return (
      <EmptyState
        icon={Network}
        title="No network communities found"
        description="Adjust your global filters or load a transaction dataset to inspect connected account communities."
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 flex items-center gap-2 text-xs text-[var(--text-secondary)]">
        <Info className="w-4 h-4 text-[var(--text-muted)] shrink-0" strokeWidth={1.5} />
        <span>
          Communities group accounts with dense internal transfers (connected components). Community membership alone is not proof of fraud.
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-[var(--border-subtle)]">
            <span className="text-xs font-semibold text-[var(--text-primary)]">
              Community Detection Graph ({communities.length} communities)
            </span>
            {selectedCommId && (
              <button
                type="button"
                onClick={() => setSelectedCommId(null)}
                className="text-[11px] font-mono text-[#3B82F6] hover:underline cursor-pointer"
              >
                Clear isolation ({selectedCommId})
              </button>
            )}
          </div>
          <div ref={containerRef} className="w-full h-[420px]" />
        </div>

        <div className="lg:col-span-4 space-y-2.5 max-h-[470px] overflow-y-auto">
          {communities.map((comm) => {
            const active = selectedCommId === comm.id;
            return (
              <button
                key={comm.id}
                type="button"
                onClick={() => setSelectedCommId(active ? null : comm.id)}
                className={`motion-press w-full text-left rounded-md border p-3 space-y-2 cursor-pointer ${
                  active
                    ? 'border-[var(--text-primary)] bg-[var(--bg-elevated)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] hover:border-[var(--border-hover)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: comm.color }}
                    />
                    <span className="text-xs font-mono font-semibold text-[var(--text-primary)]">{comm.id}</span>
                  </div>
                  <RiskBadge
                    severity={
                      comm.riskCounts.critical > 0
                        ? 'critical'
                        : comm.riskCounts.high > 0
                        ? 'high'
                        : comm.riskCounts.medium > 0
                        ? 'medium'
                        : 'normal'
                    }
                  />
                </div>

                <div className="grid grid-cols-3 gap-2 text-[11px] font-mono tabular-nums text-[var(--text-secondary)]">
                  <div>
                    <span className="text-[var(--text-muted)] block">Size</span>
                    <span className="text-[var(--text-primary)]">{comm.size} accts</span>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)] block">Volume</span>
                    <span className="text-[var(--text-primary)]">{formatCurrencyINR(comm.totalVolume)}</span>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)] block">Avg Risk</span>
                    <span className="text-[var(--text-primary)]">{comm.avgRiskScore}/100</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
