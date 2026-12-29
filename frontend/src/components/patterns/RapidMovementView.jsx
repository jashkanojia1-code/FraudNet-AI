import * as echarts from 'echarts';
import { Zap } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { formatCurrencyINR } from '../../data/dashboardMetrics';
import RiskBadge from '../ui/RiskBadge';
import { EmptyState } from '../ui/StateViews';

const RISK_COLOR = {
  critical: '#F87171',
  high: '#FB923C',
  medium: '#FACC15',
};

export default function RapidMovementView({ events }) {
  const chartRef = useRef(null);

  useEffect(() => {
    if (!chartRef.current || events.length === 0) return;

    const chart = echarts.init(chartRef.current);

    chart.setOption({
      backgroundColor: 'transparent',
      grid: { top: 24, right: 24, bottom: 44, left: 52 },
      tooltip: {
        trigger: 'item',
        backgroundColor: '#111113',
        borderColor: '#27272A',
        borderWidth: 1,
        textStyle: {
          color: '#FAFAFA',
          fontFamily: 'JetBrains Mono, monospace',
          fontSize: 12,
        },
        formatter: (params) => {
          const ev = params.data.raw;
          return [
            `<strong>${ev.accountId}</strong> (${ev.id})`,
            `Delay: ${ev.timeDeltaMinutes} min`,
            `Onward: ${ev.onwardPct}%`,
            `In: ${formatCurrencyINR(ev.incomingAmount)} → Out: ${formatCurrencyINR(ev.outgoingAmount)}`,
          ].join('<br/>');
        },
      },
      xAxis: {
        type: 'value',
        name: 'Time Delta (min)',
        nameLocation: 'middle',
        nameGap: 28,
        nameTextStyle: { color: '#71717A', fontSize: 11 },
        axisLine: { lineStyle: { color: '#27272A' } },
        axisLabel: { color: '#71717A', fontFamily: 'JetBrains Mono', fontSize: 11 },
        splitLine: { lineStyle: { color: '#27272A', type: 'dashed' } },
      },
      yAxis: {
        type: 'value',
        name: 'Onward %',
        min: 0,
        max: 110,
        nameTextStyle: { color: '#71717A', fontSize: 11 },
        axisLine: { show: false },
        axisLabel: { color: '#71717A', fontFamily: 'JetBrains Mono', fontSize: 11, formatter: '{value}%' },
        splitLine: { lineStyle: { color: '#27272A', type: 'dashed' } },
      },
      series: [
        {
          type: 'scatter',
          symbolSize: (val) => Math.max(12, Math.min(28, Math.round(val[2] / 2500))),
          data: events.map((ev) => ({
            value: [ev.timeDeltaMinutes, ev.onwardPct, ev.outgoingAmount],
            raw: ev,
            itemStyle: {
              color: RISK_COLOR[ev.severity] || '#3B82F6',
              opacity: 0.85,
              borderColor: '#09090B',
              borderWidth: 1,
            },
          })),
        },
      ],
    });

    const observer = new ResizeObserver(() => chart.resize());
    observer.observe(chartRef.current);

    return () => {
      observer.disconnect();
      chart.dispose();
    };
  }, [events]);

  if (events.length === 0) {
    return (
      <EmptyState
        icon={Zap}
        title="No rapid fund-movement sequences found"
        description="Rapid movement appears when an account receives funds and transfers a high percentage onward within a short time interval."
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-md border border-[#27272A] bg-[#111113] p-4 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold tracking-tight text-[#FAFAFA]">
              Rapid Movement Scatter Plot
            </h3>
            <p className="text-xs text-[#71717A]">
              Top-left cluster indicates high percentage of funds forwarded within unusually short time intervals.
            </p>
          </div>
          <span className="text-[11px] font-mono tabular-nums text-[#A1A1AA]">
            {events.length} pass-through pairs
          </span>
        </div>
        <div ref={chartRef} className="w-full h-[300px]" />
      </div>

      <div className="rounded-md border border-[#27272A] bg-[#111113] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#27272A]">
          <h4 className="text-xs font-semibold text-[#FAFAFA]">Pass-Through Timing Breakdown</h4>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#27272A] text-[#A1A1AA] font-medium">
                <th className="px-4 py-2.5">Account</th>
                <th className="px-4 py-2.5">Pair</th>
                <th className="px-4 py-2.5">Time Delta</th>
                <th className="px-4 py-2.5">Incoming</th>
                <th className="px-4 py-2.5">Outgoing</th>
                <th className="px-4 py-2.5">Onward %</th>
                <th className="px-4 py-2.5">Risk</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#27272A] font-mono tabular-nums">
              {events.map((ev) => (
                <tr key={ev.id} className="hover:bg-[#18181B] transition-colors h-[42px]">
                  <td className="px-4 py-2 text-[#FAFAFA] font-semibold">{ev.accountId}</td>
                  <td className="px-4 py-2 text-[#A1A1AA]">{ev.id}</td>
                  <td className="px-4 py-2 text-[#FAFAFA]">{ev.timeDeltaMinutes} min</td>
                  <td className="px-4 py-2 text-[#A1A1AA]">{formatCurrencyINR(ev.incomingAmount)}</td>
                  <td className="px-4 py-2 text-[#FAFAFA]">{formatCurrencyINR(ev.outgoingAmount)}</td>
                  <td className="px-4 py-2 text-[#FB923C] font-semibold">{ev.onwardPct}%</td>
                  <td className="px-4 py-2">
                    <RiskBadge severity={ev.severity} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
