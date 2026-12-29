import cytoscape from 'cytoscape';
import { Clock, Pause, Play, RotateCcw, Zap } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { formatCurrencyINR } from '../../../data/dashboardMetrics';
import { EmptyState } from '../../ui/StateViews';

export default function TemporalNetworkView({ slices }) {
  const [stepIdx, setStepIdx] = useState(() => Math.max(0, slices.length - 1));
  const [playing, setPlaying] = useState(false);
  const containerRef = useRef(null);
  const cyRef = useRef(null);

  const safeIdx = Math.min(stepIdx, Math.max(0, slices.length - 1));
  const activeSlice = slices[safeIdx] || null;

  useEffect(() => {
    if (!playing || slices.length === 0) return undefined;
    const timer = setInterval(() => {
      setStepIdx((prev) => {
        if (prev >= slices.length - 1) {
          setPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 900);
    return () => clearInterval(timer);
  }, [playing, slices.length]);

  useEffect(() => {
    if (!containerRef.current || !activeSlice) return;
    if (cyRef.current) cyRef.current.destroy();

    const nodeSet = new Set();
    const spikeSet = new Set(activeSlice.spikeAccounts || []);
    activeSlice.transactions.forEach((tx) => {
      nodeSet.add(tx.source_account);
      nodeSet.add(tx.destination_account);
    });

    const elements = [
      ...Array.from(nodeSet).map((id) => ({
        data: { id, label: id, isSpike: spikeSet.has(id) },
      })),
      ...activeSlice.transactions.map((tx) => ({
        data: {
          id: tx.transaction_id,
          source: tx.source_account,
          target: tx.destination_account,
          isLatest: tx.transaction_id === activeSlice.latestTx.transaction_id,
        },
      })),
    ];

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
            'text-margin-y': 5,
            width: 30,
            height: 30,
          },
        },
        {
          selector: 'node[?isSpike]',
          style: {
            'background-color': '#1C110B',
            'border-color': '#FB923C',
            'border-width': 2.5,
          },
        },
        {
          selector: 'edge',
          style: {
            width: 1.5,
            'line-color': '#3F3F46',
            'target-arrow-color': '#3F3F46',
            'target-arrow-shape': 'triangle',
            'curve-style': 'bezier',
          },
        },
        {
          selector: 'edge[?isLatest]',
          style: {
            width: 3,
            'line-color': '#3B82F6',
            'target-arrow-color': '#3B82F6',
          },
        },
      ],
      layout: { name: 'circle', padding: 36, animate: false },
    });

    cyRef.current = cy;
    cy.resize();

    return () => {
      cy.destroy();
      cyRef.current = null;
    };
  }, [activeSlice]);

  if (!activeSlice) {
    return (
      <EmptyState
        icon={Clock}
        title="No timestamped transactions for temporal playback"
        description="Upload transactions with valid ISO timestamps to watch network connections evolve over time."
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-md border border-[#27272A] bg-[#111113] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (!playing && safeIdx >= slices.length - 1) setStepIdx(0);
                setPlaying((p) => !p);
              }}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#FAFAFA] bg-[#FAFAFA] px-3 py-1.5 text-xs font-semibold text-[#09090B] hover:bg-[#E4E4E7] cursor-pointer"
            >
              {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {playing ? 'Pause' : 'Play'}
            </button>

            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                setStepIdx(0);
              }}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#27272A] bg-[#18181B] px-2.5 py-1.5 text-xs text-[#A1A1AA] hover:text-[#FAFAFA] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>

          <div className="text-xs font-mono tabular-nums text-[#FAFAFA]">
            Step {activeSlice.step}/{slices.length} · {new Date(activeSlice.timestamp).toLocaleString()}
          </div>
        </div>

        <input
          type="range"
          min={0}
          max={Math.max(0, slices.length - 1)}
          value={safeIdx}
          onChange={(e) => {
            setPlaying(false);
            setStepIdx(Number(e.target.value));
          }}
          className="w-full accent-[#3B82F6] cursor-pointer"
        />

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
          <span className="text-[#A1A1AA]">
            New edge: <strong className="text-[#3B82F6]">{activeSlice.latestTx.transaction_id}</strong> (
            {activeSlice.latestTx.source_account} → {activeSlice.latestTx.destination_account},{' '}
            {formatCurrencyINR(activeSlice.latestTx.amount)})
          </span>

          {activeSlice.spikeAccounts.length > 0 && (
            <span className="inline-flex items-center gap-1 text-[#FB923C]">
              <Zap className="w-3.5 h-3.5" strokeWidth={1.5} />
              Activity spikes: {activeSlice.spikeAccounts.join(', ')}
            </span>
          )}
        </div>
      </div>

      <div className="rounded-md border border-[#27272A] bg-[#09090B] p-3">
        <div ref={containerRef} className="w-full h-[400px]" />
      </div>
    </div>
  );
}
