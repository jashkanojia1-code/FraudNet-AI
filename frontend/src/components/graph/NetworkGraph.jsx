import cytoscape from 'cytoscape';
import { Maximize2, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { useEffect, useRef } from 'react';

export default function NetworkGraph({
  nodes,
  edges,
  selectedAccountId,
  selectedEdgeId,
  highlightedAccountIds,
  onSelectAccount,
  onSelectEdge,
  onResetSelection,
}) {
  const containerRef = useRef(null);
  const cyRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current) return;

    if (cyRef.current) {
      cyRef.current.destroy();
    }

    const cy = cytoscape({
      container: containerRef.current,
      elements: [...nodes, ...edges],
      minZoom: 0.35,
      maxZoom: 2.8,
      wheelSensitivity: 0.2,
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
            width: 'data(size)',
            height: 'data(size)',
          },
        },
        {
          selector: 'node[risk="medium"]',
          style: {
            'background-color': '#18150B',
            'border-color': '#FACC15',
          },
        },
        {
          selector: 'node[risk="high"]',
          style: {
            'background-color': '#1C110B',
            'border-color': '#FB923C',
          },
        },
        {
          selector: 'node[risk="critical"]',
          style: {
            'background-color': '#1C0D0E',
            'border-color': '#F87171',
          },
        },
        {
          selector: 'edge',
          style: {
            width: 'data(width)',
            'line-color': '#334155',
            'target-arrow-color': '#334155',
            'target-arrow-shape': 'triangle',
            'arrow-scale': 0.85,
            'curve-style': 'bezier',
            opacity: 0.75,
          },
        },
        {
          selector: 'edge[?isSuspicious]',
          style: {
            'line-color': '#FB923C',
            'target-arrow-color': '#FB923C',
            opacity: 0.9,
          },
        },
        {
          selector: 'edge[severity="critical"]',
          style: {
            'line-color': '#F87171',
            'target-arrow-color': '#F87171',
            opacity: 0.95,
          },
        },
        {
          selector: '.dimmed',
          style: {
            opacity: 0.25,
          },
        },
        {
          selector: 'node.focused',
          style: {
            'border-width': 2.5,
            opacity: 1,
          },
        },
        {
          selector: 'edge.focused',
          style: {
            opacity: 1,
            width: 3,
          },
        },
      ],
      layout: {
        name: nodes.length <= 12 ? 'circle' : 'cose',
        padding: 44,
        animate: false,
      },
    });

    cy.on('tap', 'node', (evt) => {
      onSelectAccount?.(evt.target.id());
    });

    cy.on('tap', 'edge', (evt) => {
      onSelectEdge?.(evt.target.data());
    });

    cy.on('tap', (evt) => {
      if (evt.target === cy) {
        onResetSelection?.();
      }
    });

    cyRef.current = cy;
    cy.resize();

    return () => {
      cy.destroy();
      cyRef.current = null;
    };
  }, [nodes, edges, onSelectAccount, onSelectEdge, onResetSelection]);

  // Apply DESIGN.md focus/dimming (opacity 0.25 for unrelated nodes/edges)
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;

    cy.elements().removeClass('dimmed focused');

    const hasCycleHighlight = highlightedAccountIds && highlightedAccountIds.length > 0;

    if (hasCycleHighlight) {
      const set = new Set(highlightedAccountIds);
      cy.nodes().forEach((n) => {
        if (set.has(n.id())) n.addClass('focused');
        else n.addClass('dimmed');
      });
      cy.edges().forEach((e) => {
        if (set.has(e.source().id()) && set.has(e.target().id())) e.addClass('focused');
        else e.addClass('dimmed');
      });
      return;
    }

    if (selectedAccountId) {
      const selectedNode = cy.getElementById(selectedAccountId);
      if (selectedNode.length > 0) {
        const neighborhood = selectedNode.closedNeighborhood();
        cy.elements().not(neighborhood).addClass('dimmed');
        neighborhood.addClass('focused');
      }
      return;
    }

    if (selectedEdgeId) {
      const selectedEdge = cy.getElementById(selectedEdgeId);
      if (selectedEdge.length > 0) {
        const connected = selectedEdge.connectedNodes().union(selectedEdge);
        cy.elements().not(connected).addClass('dimmed');
        connected.addClass('focused');
      }
    }
  }, [selectedAccountId, selectedEdgeId, highlightedAccountIds]);

  function handleZoom(factor) {
    const cy = cyRef.current;
    if (!cy) return;
    cy.zoom({
      level: cy.zoom() * factor,
      renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 },
    });
  }

  function handleFit() {
    const cy = cyRef.current;
    if (!cy) return;
    cy.fit(undefined, 36);
  }

  return (
    <div className="relative w-full h-full min-h-[480px] rounded-md border border-[#27272A] bg-[#09090B] overflow-hidden">
      {/* Subtle 1px matte grid background */}
      <div
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          backgroundImage:
            'linear-gradient(to right, #1F1F23 1px, transparent 1px), linear-gradient(to bottom, #1F1F23 1px, transparent 1px)',
          backgroundSize: '32px 32px',
        }}
      />

      <div ref={containerRef} className="relative z-10 w-full h-full min-h-[480px]" />

      {/* Graph Controls */}
      <div className="absolute top-3 right-3 z-20 flex items-center gap-1 rounded-md border border-[#27272A] bg-[#111113] p-1">
        <button
          type="button"
          onClick={() => handleZoom(1.25)}
          className="p-1.5 rounded text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#18181B] cursor-pointer"
          title="Zoom in"
        >
          <ZoomIn className="w-3.5 h-3.5" strokeWidth={1.5} />
        </button>
        <button
          type="button"
          onClick={() => handleZoom(0.8)}
          className="p-1.5 rounded text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#18181B] cursor-pointer"
          title="Zoom out"
        >
          <ZoomOut className="w-3.5 h-3.5" strokeWidth={1.5} />
        </button>
        <button
          type="button"
          onClick={handleFit}
          className="p-1.5 rounded text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#18181B] cursor-pointer"
          title="Fit graph"
        >
          <Maximize2 className="w-3.5 h-3.5" strokeWidth={1.5} />
        </button>
        <button
          type="button"
          onClick={() => {
            onResetSelection?.();
            handleFit();
          }}
          className="p-1.5 rounded text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#18181B] cursor-pointer"
          title="Reset selection & view"
        >
          <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} />
        </button>
      </div>

      {/* Legend */}
      <div className="absolute bottom-3 left-3 z-20 flex flex-wrap items-center gap-3 rounded-md border border-[#27272A] bg-[#111113] px-3 py-1.5 text-[11px] font-mono text-[#A1A1AA]">
        <span className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[#F87171]" /> Critical
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[#FB923C]" /> High
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[#FACC15]" /> Medium
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[#94A3B8]" /> Normal
        </span>
      </div>
    </div>
  );
}
