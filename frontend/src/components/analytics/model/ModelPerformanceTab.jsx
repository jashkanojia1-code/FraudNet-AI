import { AlertTriangle, Cpu } from 'lucide-react';
import { useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useTheme } from '../../../context/ThemeContext';
import { ILLUSTRATIVE_EVALUATION } from '../../../data/modelPerformanceMock';
import DarkTooltip from '../../charts/DarkTooltip';

export default function ModelPerformanceTab() {
  const { palette } = useTheme();
  const { thresholds, rocCurve, prCurve, rocAuc, averagePrecision, modelComparison, datasetName } =
    ILLUSTRATIVE_EVALUATION;

  const [threshIdx, setThreshIdx] = useState(2);
  const active = thresholds[threshIdx] || thresholds[2];

  const metricCards = [
    { label: 'Precision', value: active.precision.toFixed(2) },
    { label: 'Recall', value: active.recall.toFixed(2) },
    { label: 'F1-Score', value: active.f1.toFixed(2) },
    { label: 'Accuracy', value: active.accuracy.toFixed(2) },
    { label: 'ROC-AUC', value: rocAuc.toFixed(2) },
    { label: 'Avg Precision (PR)', value: averagePrecision.toFixed(2) },
  ];

  return (
    <div className="space-y-4">
      <div
        className="rounded-md border px-4 py-3 flex items-start gap-2.5"
        style={{
          borderColor: palette.riskMedium.border,
          backgroundColor: palette.riskMedium.bg,
        }}
      >
        <AlertTriangle
          className="w-4 h-4 shrink-0 mt-0.5"
          style={{ color: palette.riskMedium.text }}
          strokeWidth={1.5}
        />
        <div className="space-y-0.5 text-xs">
          <p className="font-semibold" style={{ color: palette.riskMedium.text }}>
            Illustrative Synthetic Evaluation Benchmark — Not Live Production Metrics
          </p>
          <p className="text-[var(--text-secondary)]">
            Dataset: <span className="font-mono text-[var(--text-primary)]">{datasetName}</span>. Backend ML evaluation labels are not yet connected; metrics below demonstrate threshold &amp; curve behavior on synthetic data.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {metricCards.map((m) => (
          <div
            key={m.label}
            className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5"
          >
            <span className="text-[11px] text-[var(--text-secondary)]">{m.label}</span>
            <p className="text-lg font-semibold font-mono tabular-nums text-[var(--text-primary)] mt-1">
              {m.value}
            </p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">Threshold Analysis</h3>
              <p className="text-xs text-[var(--text-muted)]">
                Adjust classification threshold to inspect Precision / Recall / FPR trade-offs
              </p>
            </div>
            <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs font-mono tabular-nums text-[var(--text-primary)]">
              Threshold: {active.threshold.toFixed(2)}
            </span>
          </div>

          <input
            type="range"
            min={0}
            max={thresholds.length - 1}
            value={threshIdx}
            onChange={(e) => setThreshIdx(Number(e.target.value))}
            className="w-full accent-[#3B82F6] cursor-pointer"
          />

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs font-mono tabular-nums">
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5">
              <span className="text-[var(--text-muted)] block text-[10px]">Flagged Accounts</span>
              <span className="text-[var(--text-primary)] font-semibold">{active.flagged}</span>
            </div>
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5">
              <span className="text-[var(--text-muted)] block text-[10px]">False Positive Rate</span>
              <span className="font-semibold" style={{ color: palette.riskHigh.text }}>
                {(active.fpr * 100).toFixed(1)}%
              </span>
            </div>
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5">
              <span className="text-[var(--text-muted)] block text-[10px]">Precision</span>
              <span className="font-semibold" style={{ color: palette.primaryBlue }}>
                {active.precision.toFixed(2)}
              </span>
            </div>
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5">
              <span className="text-[var(--text-muted)] block text-[10px]">Recall</span>
              <span className="text-[var(--text-primary)] font-semibold">{active.recall.toFixed(2)}</span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">Confusion Matrix</h3>
          <div className="grid grid-cols-2 gap-2.5 text-center font-mono tabular-nums">
            <div
              className="rounded-md border p-3"
              style={{ borderColor: palette.primaryBlue, backgroundColor: 'rgba(59, 130, 246, 0.08)' }}
            >
              <span className="text-[11px] text-[var(--text-secondary)] block">True Positive (TP)</span>
              <span className="text-xl font-semibold text-[var(--text-primary)]">{active.tp}</span>
            </div>
            <div
              className="rounded-md border p-3"
              style={{ borderColor: palette.riskHigh.border, backgroundColor: palette.riskHigh.bg }}
            >
              <span className="text-[11px] block" style={{ color: palette.riskHigh.text }}>
                False Positive (FP)
              </span>
              <span className="text-xl font-semibold text-[var(--text-primary)]">{active.fp}</span>
            </div>
            <div
              className="rounded-md border p-3"
              style={{ borderColor: palette.riskCritical.border, backgroundColor: palette.riskCritical.bg }}
            >
              <span className="text-[11px] block" style={{ color: palette.riskCritical.text }}>
                False Negative (FN)
              </span>
              <span className="text-xl font-semibold text-[var(--text-primary)]">{active.fn}</span>
            </div>
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
              <span className="text-[11px] text-[var(--text-muted)] block">True Negative (TN)</span>
              <span className="text-xl font-semibold text-[var(--text-primary)]">{active.tn}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">ROC Curve</h3>
            <span className="text-xs font-mono tabular-nums" style={{ color: palette.primaryBlue }}>
              AUC = {rocAuc}
            </span>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={rocCurve} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid stroke={palette.borderSubtle} strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="fpr"
                  tick={{ fill: palette.textMuted, fontSize: 11, fontFamily: 'JetBrains Mono' }}
                  axisLine={{ stroke: palette.borderSubtle }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 1]}
                  tick={{ fill: palette.textMuted, fontSize: 11, fontFamily: 'JetBrains Mono' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<DarkTooltip />} />
                <Line
                  type="monotone"
                  dataKey="tpr"
                  name="TPR"
                  stroke={palette.primaryBlue}
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-2">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">Precision-Recall Curve</h3>
              <p className="text-[11px] text-[var(--text-muted)]">
                Primary curve for class-imbalanced fraud datasets
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums" style={{ color: palette.riskHigh.text }}>
              AP = {averagePrecision}
            </span>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={prCurve} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid stroke={palette.borderSubtle} strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="recall"
                  tick={{ fill: palette.textMuted, fontSize: 11, fontFamily: 'JetBrains Mono' }}
                  axisLine={{ stroke: palette.borderSubtle }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 1]}
                  tick={{ fill: palette.textMuted, fontSize: 11, fontFamily: 'JetBrains Mono' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<DarkTooltip />} />
                <Line
                  type="monotone"
                  dataKey="precision"
                  name="Precision"
                  stroke={palette.riskHigh.text}
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center gap-2">
          <Cpu className="w-4 h-4 text-[var(--text-secondary)]" strokeWidth={1.5} />
          <h3 className="text-xs font-semibold text-[var(--text-primary)]">
            Model Comparison (Synthetic Benchmark)
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
                <th className="px-4 py-2.5">Model</th>
                <th className="px-4 py-2.5">Precision</th>
                <th className="px-4 py-2.5">Recall</th>
                <th className="px-4 py-2.5">F1</th>
                <th className="px-4 py-2.5">ROC-AUC</th>
                <th className="px-4 py-2.5">Avg Prec</th>
                <th className="px-4 py-2.5">Inference</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] font-mono tabular-nums">
              {modelComparison.map((m) => (
                <tr key={m.name} className="hover:bg-[var(--bg-elevated)] h-[42px]">
                  <td className="px-4 py-2 text-[var(--text-primary)] font-sans font-medium">{m.name}</td>
                  <td className="px-4 py-2 text-[var(--text-primary)]">{m.precision.toFixed(2)}</td>
                  <td className="px-4 py-2 text-[var(--text-primary)]">{m.recall.toFixed(2)}</td>
                  <td className="px-4 py-2 font-semibold" style={{ color: palette.primaryBlue }}>
                    {m.f1.toFixed(2)}
                  </td>
                  <td className="px-4 py-2 text-[var(--text-secondary)]">{m.rocAuc.toFixed(2)}</td>
                  <td className="px-4 py-2 text-[var(--text-secondary)]">{m.avgPrecision.toFixed(2)}</td>
                  <td className="px-4 py-2 text-[var(--text-muted)]">{m.inferenceMs} ms</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
