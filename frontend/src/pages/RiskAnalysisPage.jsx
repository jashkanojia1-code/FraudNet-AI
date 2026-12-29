import { ShieldAlert } from 'lucide-react';
import { useMemo, useState } from 'react';
import AccountRiskHeatmap from '../components/charts/AccountRiskHeatmap';
import RiskScoreBreakdownChart from '../components/charts/RiskScoreBreakdownChart';
import ExplainableRiskReport from '../components/risk/ExplainableRiskReport';
import RiskBadge from '../components/ui/RiskBadge';
import { EmptyState } from '../components/ui/StateViews';
import { buildRiskHeatmapMatrix, buildRiskProfiles } from '../data/riskAnalysisBuilder';

export default function RiskAnalysisPage({ transactions, detection, dataMode }) {
  const profiles = useMemo(
    () => buildRiskProfiles(transactions, detection),
    [transactions, detection]
  );

  const heatmap = useMemo(() => buildRiskHeatmapMatrix(profiles), [profiles]);

  const [selectedId, setSelectedId] = useState(() => profiles[0]?.accountId || null);

  const activeProfile =
    profiles.find((p) => p.accountId === selectedId) || profiles[0] || null;

  if (profiles.length === 0) {
    return (
      <div className="p-6 max-w-[1440px] mx-auto">
        <EmptyState
          icon={ShieldAlert}
          title="No risk profiles available"
          description="Upload a transaction dataset to compute account risk scores, factor breakdowns, and explainable risk reports."
        />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-5 max-w-[1440px] mx-auto">
      {/* Account Selector Strip */}
      <div className="rounded-md border border-[#27272A] bg-[#111113] p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <label htmlFor="risk-account-select" className="text-xs font-medium text-[#A1A1AA]">
            Selected Account
          </label>
          <select
            id="risk-account-select"
            value={activeProfile?.accountId || ''}
            onChange={(e) => setSelectedId(e.target.value)}
            className="h-[34px] rounded-md border border-[#27272A] bg-[#09090B] px-3 text-xs font-mono text-[#FAFAFA] focus:outline-none focus:border-[#3B82F6]"
          >
            {profiles.map((p) => (
              <option key={p.accountId} value={p.accountId}>
                {p.accountId} — {p.overallScore}/100 ({p.riskCategory.toUpperCase()})
              </option>
            ))}
          </select>
          {activeProfile && <RiskBadge severity={activeProfile.riskCategory} />}
        </div>

        <span className="text-[11px] font-mono tabular-nums text-[#71717A]">
          {profiles.length} accounts scored · {dataMode === 'mock' ? 'Illustrative Rule-Based Mock' : 'Rule-Based Engine'}
        </span>
      </div>

      {/* Account Risk Heatmap */}
      <AccountRiskHeatmap
        xLabels={heatmap.xLabels}
        yLabels={heatmap.yLabels}
        data={heatmap.data}
        onSelectAccount={setSelectedId}
      />

      {/* Split Breakdown + Explainable Report */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-5">
          <RiskScoreBreakdownChart profile={activeProfile} dataMode={dataMode} />
        </div>
        <div className="lg:col-span-7">
          <ExplainableRiskReport
            profile={activeProfile}
            dataMode={dataMode}
            onSelectAccount={setSelectedId}
          />
        </div>
      </div>
    </div>
  );
}
