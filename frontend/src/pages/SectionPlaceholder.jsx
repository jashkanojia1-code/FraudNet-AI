import GhostLoader from '../components/GhostLoader';
import RiskBadge from '../components/ui/RiskBadge';
import { EmptyState, ErrorBanner } from '../components/ui/StateViews';

const SECTION_DESCRIPTIONS = {
  overview: 'KPI metrics, fraud activity timeline, risk distribution, and pattern frequency (Phase 3).',
  network: 'Interactive Cytoscape transaction network graph, account inspector, cycles, and Sankey flow (Phase 4).',
  patterns: 'Layering chains, fan-in/fan-out hub-and-spoke views, and rapid movement timelines (Phase 5).',
  risk: 'Risk score factor breakdown, account risk heatmap, and explainable risk reports (Phase 6).',
  investigations: 'Suspicious accounts/transactions queue, case status, and CSV/PDF report export (Phase 7).',
};

export default function SectionPlaceholder({ sectionId, title, detection, dataMode, loading, statusError, onDismissError }) {
  const alerts = detection?.alerts || [];
  const networks = detection?.networks || [];
  const totalTx = detection?.summary?.total_transactions || 0;

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {statusError && (
        <ErrorBanner title="Detection Notice" message={statusError} onDismiss={onDismissError} />
      )}

      {loading && (
        <div className="rounded-md border border-[#27272A] bg-[#111113] p-4 flex items-center gap-3">
          <GhostLoader />
          <div>
            <p className="text-xs font-medium text-[#FAFAFA]">Running network detection...</p>
            <p className="text-[11px] text-[#71717A]">Analyzing transaction relationships and suspicious patterns</p>
          </div>
        </div>
      )}

      <div className="rounded-md border border-[#27272A] bg-[#111113] p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold tracking-tight text-[#FAFAFA]">{title}</h2>
            <span className="rounded-md border border-[#27272A] bg-[#18181B] px-2 py-0.5 text-[11px] font-mono text-[#A1A1AA]">
              {dataMode === 'mock' ? 'Illustrative Mock' : 'Live Dataset'}
            </span>
          </div>
          <p className="text-xs text-[#A1A1AA]">{SECTION_DESCRIPTIONS[sectionId]}</p>
        </div>

        <div className="flex items-center gap-3 font-mono tabular-nums text-xs">
          <div className="rounded-md border border-[#27272A] bg-[#09090B] px-3 py-1.5">
            <span className="text-[#71717A]">TXN </span>
            <span className="text-[#FAFAFA] font-semibold">{totalTx}</span>
          </div>
          <div className="rounded-md border border-[#27272A] bg-[#09090B] px-3 py-1.5">
            <span className="text-[#71717A]">NET </span>
            <span className="text-[#FAFAFA] font-semibold">{networks.length}</span>
          </div>
          <div className="rounded-md border border-[#27272A] bg-[#09090B] px-3 py-1.5">
            <span className="text-[#71717A]">ALERTS </span>
            <span className="text-[#FAFAFA] font-semibold">{alerts.length}</span>
          </div>
        </div>
      </div>

      {alerts.length === 0 ? (
        <EmptyState
          title="No alerts in current detection run"
          description="Upload a populated transaction CSV or run detection on the sample dataset to populate this view."
        />
      ) : (
        <div className="rounded-md border border-[#27272A] bg-[#111113] overflow-hidden">
          <div className="px-4 py-3 border-b border-[#27272A] flex items-center justify-between">
            <span className="text-xs font-medium text-[#A1A1AA]">Active Dataset Preview</span>
            <span className="text-[11px] font-mono tabular-nums text-[#71717A]">{alerts.length} suspicious indicators</span>
          </div>
          <div className="divide-y divide-[#27272A]">
            {alerts.map((alert, idx) => (
              <div
                key={`${alert.pattern_type}_${idx}`}
                className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 hover:bg-[#18181B] transition-colors"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-2">
                    <RiskBadge severity={alert.severity} />
                    <span className="text-xs font-mono text-[#FAFAFA]">{alert.pattern_type}</span>
                  </div>
                  <p className="text-xs text-[#A1A1AA]">{alert.short_explanation}</p>
                </div>
                <span className="text-[11px] font-mono tabular-nums text-[#71717A]">
                  {(alert.involved_account_ids || []).join(' · ')}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
