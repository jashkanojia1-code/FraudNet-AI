import * as echarts from 'echarts';
import { GitMerge } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useTheme } from '../../context/ThemeContext';
import { formatCurrencyINR } from '../../data/dashboardMetrics';
import { EmptyState } from '../ui/StateViews';

export default function SankeyFlowChart({ nodes, links }) {
  const { palette } = useTheme();
  const chartRef = useRef(null);

  useEffect(() => {
    if (!chartRef.current || nodes.length === 0 || links.length === 0) return;

    const chart = echarts.init(chartRef.current);

    const themedNodes = nodes.map((n) => ({
      ...n,
      itemStyle: {
        color: n.name.endsWith('(return)') ? palette.riskCritical.text : palette.elevated,
        borderColor: n.name.endsWith('(return)') ? palette.riskCritical.border : palette.borderHover,
        borderWidth: 1,
      },
    }));

    chart.setOption({
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'item',
        triggerOn: 'mousemove',
        backgroundColor: palette.surface,
        borderColor: palette.borderSubtle,
        borderWidth: 1,
        textStyle: {
          color: palette.textPrimary,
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
          data: themedNodes,
          links,
          label: {
            color: palette.textPrimary,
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
  }, [nodes, links, palette]);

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
    <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold tracking-tight text-[var(--text-primary)]">
            Sankey Money Flow
          </h3>
          <p className="text-xs text-[var(--text-muted)]">
            Origin → intermediary → destination flow. Circular return edges are labelled{' '}
            <span className="font-mono" style={{ color: palette.riskCritical.text }}>
              (return)
            </span>
            .
          </p>
        </div>
        <div className="flex items-center gap-3 text-[11px] font-mono text-[var(--text-secondary)]">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-1.5 rounded" style={{ backgroundColor: palette.riskHigh.text }} /> Suspicious flow
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-1.5 rounded" style={{ backgroundColor: palette.primaryBlue }} /> Standard flow
          </span>
        </div>
      </div>

      <div ref={chartRef} className="w-full h-[460px]" />
    </div>
  );
}
