import * as echarts from 'echarts';
import { Info, Layers } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useTheme } from '../../../context/ThemeContext';
import { EmptyState } from '../../ui/StateViews';

export default function CommunityDensityView({ communities }) {
  const { palette } = useTheme();
  const chartRef = useRef(null);

  useEffect(() => {
    if (!chartRef.current || communities.length === 0) return;

    const chart = echarts.init(chartRef.current);

    chart.setOption({
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: palette.surface,
        borderColor: palette.borderSubtle,
        borderWidth: 1,
        textStyle: { color: palette.textPrimary, fontFamily: 'JetBrains Mono, monospace', fontSize: 12 },
      },
      legend: {
        data: ['Internal Edges', 'External Edges', 'Density (x10)'],
        textStyle: { color: palette.textSecondary, fontSize: 11 },
        top: 0,
      },
      grid: { top: 36, right: 20, bottom: 28, left: 40 },
      xAxis: {
        type: 'category',
        data: communities.map((c) => c.id),
        axisLine: { lineStyle: { color: palette.borderSubtle } },
        axisLabel: { color: palette.textPrimary, fontFamily: 'JetBrains Mono', fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        axisLine: { show: false },
        axisLabel: { color: palette.textMuted, fontFamily: 'JetBrains Mono', fontSize: 11 },
        splitLine: { lineStyle: { color: palette.borderSubtle, type: 'dashed' } },
      },
      series: [
        {
          name: 'Internal Edges',
          type: 'bar',
          data: communities.map((c) => c.internalEdges),
          itemStyle: { color: palette.primaryBlue, borderRadius: [4, 4, 0, 0] },
        },
        {
          name: 'External Edges',
          type: 'bar',
          data: communities.map((c) => c.externalEdges),
          itemStyle: { color: palette.riskHigh.text, borderRadius: [4, 4, 0, 0] },
        },
        {
          name: 'Density (x10)',
          type: 'bar',
          data: communities.map((c) => Number((c.density * 10).toFixed(2))),
          itemStyle: { color: palette.riskMedium.text, borderRadius: [4, 4, 0, 0] },
        },
      ],
    });

    const observer = new ResizeObserver(() => chart.resize());
    observer.observe(chartRef.current);

    return () => {
      observer.disconnect();
      chart.dispose();
    };
  }, [communities, palette]);

  if (communities.length === 0) {
    return (
      <EmptyState
        icon={Layers}
        title="No community metrics to compare"
        description="Load transactions to inspect internal/external edge density and community risk distribution."
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold tracking-tight text-[var(--text-primary)]">
              Network Density &amp; Internal vs. External Edges
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              Density = internal directed transfers / maximum possible directed edges inside each community.
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
            <Info className="w-3.5 h-3.5 text-[var(--text-muted)]" strokeWidth={1.5} />
            High density indicates tight coordination, not proof of fraud.
          </div>
        </div>

        <div ref={chartRef} className="w-full h-[280px]" />
      </div>

      <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)] font-medium">
              <th className="px-4 py-2.5">Community</th>
              <th className="px-4 py-2.5">Size</th>
              <th className="px-4 py-2.5">Density</th>
              <th className="px-4 py-2.5">Internal / External</th>
              <th className="px-4 py-2.5">High+Crit Accounts</th>
              <th className="px-4 py-2.5">Avg Risk</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)] font-mono tabular-nums">
            {communities.map((c) => (
              <tr key={c.id} className="hover:bg-[var(--bg-elevated)] h-[42px]">
                <td className="px-4 py-2 text-[var(--text-primary)] font-semibold">{c.id}</td>
                <td className="px-4 py-2 text-[var(--text-secondary)]">{c.size}</td>
                <td className="px-4 py-2" style={{ color: palette.riskMedium.text }}>{c.density}</td>
                <td className="px-4 py-2 text-[var(--text-secondary)]">
                  {c.internalEdges} / {c.externalEdges}
                </td>
                <td className="px-4 py-2" style={{ color: palette.riskCritical.text }}>{c.highRiskCount}</td>
                <td className="px-4 py-2 text-[var(--text-primary)]">{c.avgRiskScore}/100</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
