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
import { ILLUSTRATIVE_EVALUATION } from '../../../data/modelPerformanceMock';
import DarkTooltip from '../../charts/DarkTooltip';

export default function ModelPerformanceTab() {
  const { thresholds, rocCurve, prCurve, rocAuc, averagePrecision, modelComparison, datasetName } =
    ILLUSTRATIVE_EVALUATION;

  const [threshIdx, setThreshIdx] = useState(2); // 0.55 default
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
      {/* Synthetic Evaluation Warning Banner */}
      <div className="rounded-md border border-[#713F12] bg-[rgba(234,179,8,0.08)] px-4 py-3 flex items-start gap-2.5">
        <AlertTriangle className="w-4 h-4 text-[#FACC15] shrink-0 mt-0.5" strokeWidth={1.5} />
        <div className="space-y-0.5 text-xs">
          <p className="font-semibold text-[#FACC15]">
            Illustrative Synthetic Evaluation Benchmark — Not Live Production Metrics
          </p>
          <p className="text-[#A1A1AA]">
            Dataset: <span className="font-mono text-[#FAFAFA]">{datasetName}</span>. Backend ML evaluation labels are not yet connected; metrics below demonstrate threshold &amp; curve behavior on synthetic data.
          </p>
        </div>
      </div>

      {/* Model Metrics Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {metricCards.map((m) => (
          <div key={m.label} className="rounded-md border border-[#27272A] bg-[#111113] p-3.5">
            <span className="text-[11px] text-[#A1A1AA]">{m.label}</span>
            <p className="text-lg font-semibold font-mono tabular-nums text-[#FAFAFA] mt-1">
              {m.value}
            </p>
          </div>
        ))}
      </div>

      {/* Threshold Analysis + Confusion Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 rounded-md border border-[#27272A] bg-[#111113] p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[#FAFAFA]">Threshold Analysis</h3>
              <p className="text-xs text-[#71717A]">
                Adjust classification threshold to inspect Precision / Recall / FPR trade-offs
              </p>
            </div>
            <span className="rounded-md border border-[#27272A] bg-[#09090B] px-2.5 py-1 text-xs font-mono tabular-nums text-[#FAFAFA]">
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
            <div className="rounded-md border border-[#27272A] bg-[#09090B] p-2.5">
              <span className="text-[#71717A] block text-[10px]">Flagged Accounts</span>
              <span className="text-[#FAFAFA] font-semibold">{active.flagged}</span>
            </div>
            <div className="rounded-md border border-[#27272A] bg-[#09090B] p-2.5">
              <span className="text-[#71717A] block text-[10px]">False Positive Rate</span>
              <span className="text-[#FB923C] font-semibold">{(active.fpr * 100).toFixed(1)}%</span>
            </div>
            <div className="rounded-md border border-[#27272A] bg-[#09090B] p-2.5">
              <span className="text-[#71717A] block text-[10px]">Precision</span>
              <span className="text-[#3B82F6] font-semibold">{active.precision.toFixed(2)}</span>
            </div>
            <div className="rounded-md border border-[#27272A] bg-[#09090B] p-2.5">
              <span className="text-[#71717A] block text-[10px]">Recall</span>
              <span className="text-[#FAFAFA] font-semibold">{active.recall.toFixed(2)}</span>
            </div>
          </div>
        </div>

        {/* Confusion Matrix */}
        <div className="lg:col-span-5 rounded-md border border-[#27272A] bg-[#111113] p-4 space-y-3">
          <h3 className="text-sm font-semibold text-[#FAFAFA]">Confusion Matrix</h3>
          <div className="grid grid-cols-2 gap-2.5 text-center font-mono tabular-nums">
            <div className="rounded-md border border-[#334155] bg-[rgba(59,130,246,0.10)] p-3">
              <span className="text-[11px] text-[#A1A1AA] block">True Positive (TP)</span>
              <span className="text-xl font-semibold text-[#FAFAFA]">{active.tp}</span>
            </div>
            <div className="rounded-md border border-[#7C2D12] bg-[rgba(249,115,22,0.10)] p-3">
              <span className="text-[11px] text-[#FB923C] block">False Positive (FP)</span>
              <span className="text-xl font-semibold text-[#FAFAFA]">{active.fp}</span>
            </div>
            <div className="rounded-md border border-[#7F1D1D] bg-[rgba(239,68,68,0.10)] p-3">
              <span className="text-[11px] text-[#F87171] block">False Negative (FN)</span>
              <span className="text-xl font-semibold text-[#FAFAFA]">{active.fn}</span>
            </div>
            <div className="rounded-md border border-[#27272A] bg-[#09090B] p-3">
              <span className="text-[11px] text-[#71717A] block">True Negative (TN)</span>
              <span className="text-xl font-semibold text-[#FAFAFA]">{active.tn}</span>
            </div>
          </div>
        </div>
      </div>

      {/* ROC & Precision-Recall Curves */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-md border border-[#27272A] bg-[#111113] p-4 space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#FAFAFA]">ROC Curve</h3>
            <span className="text-xs font-mono tabular-nums text-[#3B82F6]">AUC = {rocAuc}</span>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={rocCurve} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid stroke="#27272A" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="fpr" tick={{ fill: '#71717A', fontSize: 11, fontFamily: 'JetBrains Mono' }} axisLine={{ stroke: '#27272A' }} tickLine={false} />
                <YAxis domain={[0, 1]} tick={{ fill: '#71717A', fontSize: 11, fontFamily: 'JetBrains Mono' }} axisLine={false} tickLine={false} />
                <Tooltip content={<DarkTooltip />} />
                <Line type="monotone" dataKey="tpr" name="TPR" stroke="#3B82F6" strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-md border border-[#27272A] bg-[#111113] p-4 space-y-2">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-[#FAFAFA]">Precision-Recall Curve</h3>
              <p className="text-[11px] text-[#71717A]">Primary curve for class-imbalanced fraud datasets</p>
            </div>
            <span className="text-xs font-mono tabular-nums text-[#FB923C]">AP = {averagePrecision}</span>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={prCurve} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid stroke="#27272A" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="recall" tick={{ fill: '#71717A', fontSize: 11, fontFamily: 'JetBrains Mono' }} axisLine={{ stroke: '#27272A' }} tickLine={false} />
                <YAxis domain={[0, 1]} tick={{ fill: '#71717A', fontSize: 11, fontFamily: 'JetBrains Mono' }} axisLine={false} tickLine={false} />
                <Tooltip content={<DarkTooltip />} />
                <Line type="monotone" dataKey="precision" name="Precision" stroke="#FB923C" strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Model Comparison Table */}
      <div className="rounded-md border border-[#27272A] bg-[#111113] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#27272A] flex items-center gap-2">
          <Cpu className="w-4 h-4 text-[#A1A1AA]" strokeWidth={1.5} />
          <h3 className="text-xs font-semibold text-[#FAFAFA]">Model Comparison (Synthetic Benchmark)</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#27272A] text-[#A1A1AA]">
                <th className="px-4 py-2.5">Model</th>
                <th className="px-4 py-2.5">Precision</th>
                <th className="px-4 py-2.5">Recall</th>
                <th className="px-4 py-2.5">F1</th>
                <th className="px-4 py-2.5">ROC-AUC</th>
                <th className="px-4 py-2.5">Avg Prec</th>
                <th className="px-4 py-2.5">Inference</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#27272A] font-mono tabular-nums">
              {modelComparison.map((m) => (
                <tr key={m.name} className="hover:bg-[#18181B] h-[42px]">
                  <td className="px-4 py-2 text-[#FAFAFA] font-sans font-medium">{m.name}</td>
                  <td className="px-4 py-2 text-[#FAFAFA]">{m.precision.toFixed(2)}</td>
                  <td className="px-4 py-2 text-[#FAFAFA]">{m.recall.toFixed(2)}</td>
                  <td className="px-4 py-2 text-[#3B82F6] font-semibold">{m.f1.toFixed(2)}</td>
                  <td className="px-4 py-2 text-[#A1A1AA]">{m.rocAuc.toFixed(2)}</td>
                  <td className="px-4 py-2 text-[#A1A1AA]">{m.avgPrecision.toFixed(2)}</td>
                  <td className="px-4 py-2 text-[#71717A]">{m.inferenceMs} ms</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
