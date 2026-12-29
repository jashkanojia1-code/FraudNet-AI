import * as echarts from 'echarts';
import { Info, Layers } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { EmptyState } from '../../ui/StateViews';

export default function CommunityDensityView({ communities }) {
  const chartRef = useRef(null);

  useEffect(() => {
    if (!chartRef.current || communities.length === 0) return;

    const chart = echarts.init(chartRef.current);

    chart.setOption({
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: '#111113',
        borderColor: '#27272A',
        borderWidth: 1,
        textStyle: { color: '#FAFAFA', fontFamily: 'JetBrains Mono, monospace', fontSize: 12 },
      },
      legend: {
        data: ['Internal Edges', 'External Edges', 'Density (x10)'],
        textStyle: { color: '#A1A1AA', fontSize: 11 },
        top: 0,
      },
      grid: { top: 36, right: 20, bottom: 28, left: 40 },
      xAxis: {
        type: 'category',
        data: communities.map((c) => c.id),
        axisLine: { lineStyle: { color: '#27272A' } },
        axisLabel: { color: '#FAFAFA', fontFamily: 'JetBrains Mono', fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        axisLine: { show: false },
        axisLabel: { color: '#71717A', fontFamily: 'JetBrains Mono', fontSize: 11 },
        splitLine: { lineStyle: { color: '#27272A', type: 'dashed' } },
      },
      series: [
        {
          name: 'Internal Edges',
          type: 'bar',
          data: communities.map((c) => c.internalEdges),
          itemStyle: { color: '#3B82F6', borderRadius: [4, 4, 0, 0] },
        },
        {
          name: 'External Edges',
          type: 'bar',
          data: communities.map((c) => c.externalEdges),
          itemStyle: { color: '#FB923C', borderRadius: [4, 4, 0, 0] },
        },
        {
          name: 'Density (x10)',
          type: 'bar',
          data: communities.map((c) => Number((c.density * 10).toFixed(2))),
          itemStyle: { color: '#FACC15', borderRadius: [4, 4, 0, 0] },
        },
      ],
    });

    const observer = new ResizeObserver(() => chart.resize());
    observer.observe(chartRef.current);

    return () => {
      observer.disconnect();
      chart.dispose();
    };
  }, [communities]);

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
      <div className="rounded-md border border-[#27272A] bg-[#111113] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold tracking-tight text-[#FAFAFA]">
              Network Density &amp; Internal vs. External Edges
            </h3>
            <p className="text-xs text-[#71717A]">
              Density = internal directed transfers / maximum possible directed edges inside each community.
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-[#A1A1AA]">
            <Info className="w-3.5 h-3.5 text-[#71717A]" strokeWidth={1.5} />
            High density indicates tight coordination, not proof of fraud.
          </div>
        </div>

        <div ref={chartRef} className="w-full h-[280px]" />
      </div>

      <div className="rounded-md border border-[#27272A] bg-[#111113] overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#27272A] text-[#A1A1AA] font-medium">
              <th className="px-4 py-2.5">Community</th>
              <th className="px-4 py-2.5">Size</th>
              <th className="px-4 py-2.5">Density</th>
              <th className="px-4 py-2.5">Internal / External</th>
              <th className="px-4 py-2.5">High+Crit Accounts</th>
              <th className="px-4 py-2.5">Avg Risk</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#27272A] font-mono tabular-nums">
            {communities.map((c) => (
              <tr key={c.id} className="hover:bg-[#18181B] h-[42px]">
                <td className="px-4 py-2 text-[#FAFAFA] font-semibold">{c.id}</td>
                <td className="px-4 py-2 text-[#A1A1AA]">{c.size}</td>
                <td className="px-4 py-2 text-[#FACC15]">{c.density}</td>
                <td className="px-4 py-2 text-[#A1A1AA]">
                  {c.internalEdges} / {c.externalEdges}
                </td>
                <td className="px-4 py-2 text-[#F87171]">{c.highRiskCount}</td>
                <td className="px-4 py-2 text-[#FAFAFA]">{c.avgRiskScore}/100</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
