import cytoscape from 'cytoscape';
import { ArrowDownLeft, ArrowUpRight, Share2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { formatCurrencyINR } from '../../data/dashboardMetrics';
import RiskBadge from '../ui/RiskBadge';
import { EmptyState } from '../ui/StateViews';

export default function FanInOutHubView({ hubs }) {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const cyRef = useRef(null);
  const containerRef = useRef(null);

  const activeHub = hubs[selectedIdx] || hubs[0] || null;

  useEffect(() => {
    if (!containerRef.current || !activeHub) return;
    if (cyRef.current) cyRef.current.destroy();

    const elements = [
      {
        data: {
          id: activeHub.hubId,
          label: `${activeHub.hubId} (HUB)`,
          role: 'hub',
        },
      },
    ];

    const seenNodes = new Set([activeHub.hubId]);

    activeHub.incomingTxs.forEach((tx, idx) => {
      if (!seenNodes.has(tx.source_account)) {
        seenNodes.add(tx.source_account);
        elements.push({
          data: { id: tx.source_account, label: tx.source_account, role: 'fan_in' },
        });
      }
      elements.push({
        data: {
          id: `in_${tx.transaction_id}_${idx}`,
          source: tx.source_account,
          target: activeHub.hubId,
          label: formatCurrencyINR(tx.amount),
          role: 'fan_in',
        },
      });
    });

    activeHub.outgoingTxs.forEach((tx, idx) => {
      if (!seenNodes.has(tx.destination_account)) {
        seenNodes.add(tx.destination_account);
        elements.push({
          data: { id: tx.destination_account, label: tx.destination_account, role: 'fan_out' },
        });
      }
      elements.push({
        data: {
          id: `out_${tx.transaction_id}_${idx}`,
          source: activeHub.hubId,
          target: tx.destination_account,
          label: formatCurrencyINR(tx.amount),
          role: 'fan_out',
        },
      });
    });

    const cy = cytoscape({
      container: containerRef.current,
      elements,
      style: [
        {
          selector: 'node',
          style: {
            'background-color': '#111113',
            'border-width': 1.5,
            'border-color': '#334155',
            label: 'data(label)',
            color: '#FAFAFA',
            'font-family': 'JetBrains Mono, monospace',
            'font-size': '10px',
            'text-valign': 'bottom',
            'text-margin-y': 6,
            width: 34,
            height: 34,
          },
        },
        {
          selector: 'node[role="hub"]',
          style: {
            'background-color': '#1C0D0E',
            'border-color': '#F87171',
            'border-width': 2,
            width: 48,
            height: 48,
          },
        },
        {
          selector: 'node[role="fan_in"]',
          style: {
            'border-color': '#FB923C',
          },
        },
        {
          selector: 'node[role="fan_out"]',
          style: {
            'border-color': '#FACC15',
          },
        },
        {
          selector: 'edge',
          style: {
            width: 1.75,
            'line-color': '#FB923C',
            'target-arrow-color': '#FB923C',
            'target-arrow-shape': 'triangle',
            'curve-style': 'bezier',
            label: 'data(label)',
            color: '#A1A1AA',
            'font-family': 'JetBrains Mono, monospace',
            'font-size': '9px',
            'text-background-color': '#09090B',
            'text-background-opacity': 0.85,
            'text-background-padding': '2px',
          },
        },
        {
          selector: 'edge[role="fan_out"]',
          style: {
            'line-color': '#FACC15',
            'target-arrow-color': '#FACC15',
          },
        },
      ],
      layout: {
        name: 'concentric',
        concentric: (node) => (node.data('role') === 'hub' ? 2 : 1),
        levelWidth: () => 1,
        padding: 40,
        animate: false,
      },
    });

    cyRef.current = cy;
    cy.resize();

    return () => {
      cy.destroy();
      cyRef.current = null;
    };
  }, [activeHub]);

  if (!activeHub) {
    return (
      <EmptyState
        icon={Share2}
        title="No Fan-In or Fan-Out concentration hubs detected"
        description="Concentration hubs appear when a single account collects from or distributes to multiple distinct accounts in a short window."
      />
    );
  }

  return (
    <div className="space-y-4">
      {hubs.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {hubs.map((hub, idx) => (
            <button
              key={hub.hubId}
              type="button"
              onClick={() => setSelectedIdx(idx)}
              className={`rounded-md border px-3 py-1.5 text-xs font-mono cursor-pointer ${
                idx === selectedIdx
                  ? 'border-[#FAFAFA] bg-[#FAFAFA] text-[#09090B] font-semibold'
                  : 'border-[#27272A] bg-[#111113] text-[#A1A1AA] hover:text-[#FAFAFA]'
              }`}
            >
              {hub.hubId} ({hub.connectedCount} peers)
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 rounded-md border border-[#27272A] bg-[#09090B] p-3">
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#27272A]">
            <div className="flex items-center gap-2">
              <RiskBadge severity={activeHub.severity} />
              <span className="text-xs font-mono font-semibold text-[#FAFAFA]">
                Hub: {activeHub.hubId}
              </span>
            </div>
            <span className="text-[11px] font-mono tabular-nums text-[#71717A]">
              {activeHub.connectedCount} connected accounts
            </span>
          </div>
          <div ref={containerRef} className="w-full h-[360px]" />
        </div>

        <div className="lg:col-span-5 rounded-md border border-[#27272A] bg-[#111113] p-4 space-y-4">
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-md border border-[#27272A] bg-[#09090B] p-3">
              <div className="flex items-center gap-1.5 text-[11px] text-[#FB923C]">
                <ArrowDownLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
                Fan-In ({activeHub.incomingAccounts.length} accounts)
              </div>
              <p className="text-sm font-semibold font-mono tabular-nums text-[#FAFAFA] mt-1">
                {formatCurrencyINR(activeHub.totalIncoming)}
              </p>
            </div>
            <div className="rounded-md border border-[#27272A] bg-[#09090B] p-3">
              <div className="flex items-center gap-1.5 text-[11px] text-[#FACC15]">
                <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                Fan-Out ({activeHub.outgoingAccounts.length} accounts)
              </div>
              <p className="text-sm font-semibold font-mono tabular-nums text-[#FAFAFA] mt-1">
                {formatCurrencyINR(activeHub.totalOutgoing)}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="text-xs font-medium text-[#A1A1AA]">Concentration Indicators</p>
            <ul className="space-y-1 text-xs text-[#A1A1AA] list-disc pl-4">
              {activeHub.explanations.map((exp, i) => (
                <li key={i}>{exp}</li>
              ))}
            </ul>
          </div>

          <div className="space-y-1.5 pt-2 border-t border-[#27272A]">
            <p className="text-xs font-medium text-[#A1A1AA]">Spoke Transfers</p>
            <div className="max-h-44 overflow-y-auto divide-y divide-[#27272A] rounded-md border border-[#27272A] bg-[#09090B]">
              {[...activeHub.incomingTxs, ...activeHub.outgoingTxs].map((tx) => (
                <div
                  key={tx.transaction_id}
                  className="px-3 py-2 flex items-center justify-between text-xs font-mono tabular-nums"
                >
                  <span className="text-[#A1A1AA]">
                    {tx.source_account} → {tx.destination_account}
                  </span>
                  <span className="text-[#FAFAFA] font-semibold">{formatCurrencyINR(tx.amount)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
