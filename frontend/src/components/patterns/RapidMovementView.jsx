import * as echarts from 'echarts';
import { Zap } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useTheme } from '../../context/ThemeContext';
import { formatCurrencyINR } from '../../data/dashboardMetrics';
import RiskBadge from '../ui/RiskBadge';
import { EmptyState } from '../ui/StateViews';

export default function RapidMovementView({ events }) {
  const { palette } = useTheme();
  const chartRef = useRef(null);

  useEffect(() => {
    if (!chartRef.current || events.length === 0) return;

    const riskColor = {
      critical: palette.riskCritical.text,
      high: palette.riskHigh.text,
      medium: palette.riskMedium.text,
    };

    const chart = echarts.init(chartRef.current);

    chart.setOption({
      backgroundColor: 'transparent',
      grid: { top: 24, right: 24, bottom: 44, left: 52 },
      tooltip: {
        trigger: 'item',
        backgroundColor: palette.surface,
        borderColor: palette.borderSubtle,
        borderWidth: 1,
        textStyle: {
          color: palette.textPrimary,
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
        nameTextStyle: { color: palette.textMuted, fontSize: 11 },
        axisLine: { lineStyle: { color: palette.borderSubtle } },
        axisLabel: { color: palette.textMuted, fontFamily: 'JetBrains Mono', fontSize: 11 },
        splitLine: { lineStyle: { color: palette.borderSubtle, type: 'dashed' } },
      },
      yAxis: {
        type: 'value',
        name: 'Onward %',
        min: 0,
        max: 110,
        nameTextStyle: { color: palette.textMuted, fontSize: 11 },
        axisLine: { show: false },
        axisLabel: { color: palette.textMuted, fontFamily: 'JetBrains Mono', fontSize: 11, formatter: '{value}%' },
        splitLine: { lineStyle: { color: palette.borderSubtle, type: 'dashed' } },
      },
      series: [
        {
          type: 'scatter',
          symbolSize: (val) => Math.max(12, Math.min(28, Math.round(val[2] / 2500))),
          data: events.map((ev) => ({
            value: [ev.timeDeltaMinutes, ev.onwardPct, ev.outgoingAmount],
            raw: ev,
            itemStyle: {
              color: riskColor[ev.severity] || palette.primaryBlue,
              opacity: 0.85,
              borderColor: palette.canvas,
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
  }, [events, palette]);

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
      <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold tracking-tight text-[var(--text-primary)]">
              Rapid Movement Scatter Plot
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              Top-left cluster indicates high percentage of funds forwarded within unusually short time intervals.
            </p>
          </div>
          <span className="text-[11px] font-mono tabular-nums text-[var(--text-secondary)]">
            {events.length} pass-through pairs
          </span>
        </div>
        <div ref={chartRef} className="w-full h-[300px]" />
      </div>

      <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--border-subtle)]">
          <h4 className="text-xs font-semibold text-[var(--text-primary)]">Pass-Through Timing Breakdown</h4>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)] font-medium">
                <th className="px-4 py-2.5">Account</th>
                <th className="px-4 py-2.5">Pair</th>
                <th className="px-4 py-2.5">Time Delta</th>
                <th className="px-4 py-2.5">Incoming</th>
                <th className="px-4 py-2.5">Outgoing</th>
                <th className="px-4 py-2.5">Onward %</th>
                <th className="px-4 py-2.5">Risk</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] font-mono tabular-nums">
              {events.map((ev) => (
                <tr key={ev.id} className="hover:bg-[var(--bg-elevated)] transition-colors h-[42px]">
                  <td className="px-4 py-2 text-[var(--text-primary)] font-semibold">{ev.accountId}</td>
                  <td className="px-4 py-2 text-[var(--text-secondary)]">{ev.id}</td>
                  <td className="px-4 py-2 text-[var(--text-primary)]">{ev.timeDeltaMinutes} min</td>
                  <td className="px-4 py-2 text-[var(--text-secondary)]">{formatCurrencyINR(ev.incomingAmount)}</td>
                  <td className="px-4 py-2 text-[var(--text-primary)]">{formatCurrencyINR(ev.outgoingAmount)}</td>
                  <td className="px-4 py-2 font-semibold" style={{ color: palette.riskHigh.text }}>
                    {ev.onwardPct}%
                  </td>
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
