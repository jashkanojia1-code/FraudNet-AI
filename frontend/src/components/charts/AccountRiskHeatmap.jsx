import * as echarts from 'echarts';
import { Grid } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { EmptyState } from '../ui/StateViews';

export default function AccountRiskHeatmap({ xLabels, yLabels, data, onSelectAccount }) {
  const chartRef = useRef(null);

  useEffect(() => {
    if (!chartRef.current || yLabels.length === 0) return;

    const chart = echarts.init(chartRef.current);

    chart.setOption({
      backgroundColor: 'transparent',
      tooltip: {
        position: 'top',
        backgroundColor: '#111113',
        borderColor: '#27272A',
        borderWidth: 1,
        textStyle: {
          color: '#FAFAFA',
          fontFamily: 'JetBrains Mono, monospace',
          fontSize: 12,
        },
        formatter: (params) => {
          const [xIdx, yIdx, val] = params.value;
          return `${yLabels[yIdx]} · ${xLabels[xIdx]}<br/>Intensity: <strong>${val}/100</strong>`;
        },
      },
      grid: { top: 12, right: 20, bottom: 32, left: 86 },
      xAxis: {
        type: 'category',
        data: xLabels,
        axisLine: { lineStyle: { color: '#27272A' } },
        axisLabel: { color: '#A1A1AA', fontSize: 11 },
        splitArea: { show: false },
      },
      yAxis: {
        type: 'category',
        data: yLabels,
        inverse: true,
        axisLine: { show: false },
        axisLabel: { color: '#FAFAFA', fontFamily: 'JetBrains Mono', fontSize: 11 },
      },
      visualMap: {
        min: 0,
        max: 100,
        show: false,
        inRange: {
          color: ['#111113', '#1E293B', '#FACC15', '#FB923C', '#F87171'],
        },
      },
      series: [
        {
          type: 'heatmap',
          data,
          label: {
            show: true,
            color: '#FAFAFA',
            fontFamily: 'JetBrains Mono',
            fontSize: 10,
          },
          itemStyle: {
            borderColor: '#09090B',
            borderWidth: 2,
          },
        },
      ],
    });

    chart.on('click', (params) => {
      if (Array.isArray(params.value)) {
        const acc = yLabels[params.value[1]];
        if (acc) onSelectAccount?.(acc);
      }
    });

    const observer = new ResizeObserver(() => chart.resize());
    observer.observe(chartRef.current);

    return () => {
      observer.disconnect();
      chart.dispose();
    };
  }, [xLabels, yLabels, data, onSelectAccount]);

  if (yLabels.length === 0) {
    return (
      <EmptyState
        icon={Grid}
        title="No accounts available for risk heatmap"
        description="Upload a transaction dataset to visualize account-level risk clusters across detection dimensions."
      />
    );
  }

  return (
    <div className="rounded-md border border-[#27272A] bg-[#111113] p-4 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold tracking-tight text-[#FAFAFA]">Account Risk Heatmap</h3>
          <p className="text-xs text-[#71717A]">Click any row to inspect that account&apos;s explainable risk report</p>
        </div>
        <div className="flex items-center gap-2 text-[11px] font-mono text-[#A1A1AA]">
          <span className="w-2.5 h-2.5 rounded-sm bg-[#1E293B] border border-[#27272A]" /> Low
          <span className="w-2.5 h-2.5 rounded-sm bg-[#FACC15]" /> Med
          <span className="w-2.5 h-2.5 rounded-sm bg-[#FB923C]" /> High
          <span className="w-2.5 h-2.5 rounded-sm bg-[#F87171]" /> Critical
        </div>
      </div>

      <div ref={chartRef} className="w-full" style={{ height: `${Math.max(220, yLabels.length * 34 + 54)}px` }} />
    </div>
  );
}
