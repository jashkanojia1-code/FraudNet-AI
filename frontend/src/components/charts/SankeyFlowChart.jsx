import * as echarts from 'echarts';
import { GitMerge } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { formatCurrencyINR } from '../../data/dashboardMetrics';
import { EmptyState } from '../ui/StateViews';

export default function SankeyFlowChart({ nodes, links }) {
  const chartRef = useRef(null);

  useEffect(() => {
    if (!chartRef.current || nodes.length === 0 || links.length === 0) return;

    const chart = echarts.init(chartRef.current);

    chart.setOption({
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'item',
        triggerOn: 'mousemove',
        backgroundColor: '#111113',
        borderColor: '#27272A',
        borderWidth: 1,
        textStyle: {
          color: '#FAFAFA',
          fontFamily: 'JetBrains Mono, monospace',
          fontSize: 12,
        },
        formatter: (params) => {
          if (params.dataType === 'edge') {
            return `${params.data.source} → ${params.data.target}<br/>Amount: <strong>${formatCurrencyINR(params.data.value)}</strong>`;
          }
          return `Account: <strong>${params.name}</strong>`;
        },
      },
      series: [
        {
          type: 'sankey',
          layout: 'none',
          emphasis: { focus: 'adjacency' },
          nodeAlign: 'justify',
          nodeGap: 14,
          nodeWidth: 14,
          draggable: true,
          data: nodes,
          links,
          label: {
            color: '#FAFAFA',
            fontFamily: 'JetBrains Mono, monospace',
            fontSize: 11,
          },
          lineStyle: {
            curveness: 0.45,
          },
        },
      ],
    });

    const observer = new ResizeObserver(() => {
      chart.resize();
    });
    observer.observe(chartRef.current);

    return () => {
      observer.disconnect();
      chart.dispose();
    };
  }, [nodes, links]);

  if (nodes.length === 0 || links.length === 0) {
    return (
      <EmptyState
        icon={GitMerge}
        title="No money flow paths available"
        description="Upload a transaction dataset to visualize how funds move from origin accounts through intermediaries."
      />
    );
  }

  return (
    <div className="rounded-md border border-[#27272A] bg-[#111113] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold tracking-tight text-[#FAFAFA]">Sankey Money Flow</h3>
          <p className="text-xs text-[#71717A]">
            Origin → intermediary → destination flow. Circular return edges are labelled <span className="font-mono text-[#F87171]">(return)</span>.
          </p>
        </div>
        <div className="flex items-center gap-3 text-[11px] font-mono text-[#A1A1AA]">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-1.5 rounded bg-[#FB923C]" /> Suspicious flow
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-1.5 rounded bg-[#3B82F6]" /> Standard flow
          </span>
        </div>
      </div>

      <div ref={chartRef} className="w-full h-[460px]" />
    </div>
  );
}
