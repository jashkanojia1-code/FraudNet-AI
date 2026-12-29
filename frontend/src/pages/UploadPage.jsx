import { useState } from 'react';
import { ArrowRight, CheckCircle2, Database, FileSpreadsheet, LogOut, Network, Upload } from 'lucide-react';
import ErrorAlertCard from '../components/ErrorAlertCard';
import FancyButton from '../components/FancyButton';
import GhostLoader from '../components/GhostLoader';
import { EmptyState, ErrorBanner, SkeletonBlock } from '../components/ui/StateViews';

const API_BASE = 'http://localhost:5000/api/v1';

export default function UploadPage({ investigator, onUploadSuccess, onLoadMock, onSignOut, canReturnToWorkspace, onReturnToWorkspace }) {
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState(null);
  const [networkError, setNetworkError] = useState('');

  async function processFile(file) {
    if (!file) return;
    setUploading(true);
    setNetworkError('');
    setUploadResult(null);

    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch(`${API_BASE}/transactions/upload`, {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        const errPayload = await res.json().catch(() => ({}));
        throw new Error(errPayload.error || `Upload failed with status ${res.status}`);
      }

      const data = await res.json();
      setUploadResult({ ...data, fileName: file.name });
    } catch (err) {
      setNetworkError(
        err.message === 'Failed to fetch'
          ? 'Backend API (localhost:5000) is offline. You can start the backend or load the illustrative sample dataset below.'
          : err.message
      );
    } finally {
      setUploading(false);
    }
  }

  function handleDrop(e) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    processFile(file);
  }

  const hasAcceptedRows = (uploadResult?.accepted_count || 0) > 0;
  const isEmptyDataset = uploadResult && uploadResult.accepted_count === 0 && uploadResult.rejected_count === 0;

  return (
    <div className="min-h-screen bg-[#09090B] text-[#FAFAFA] flex flex-col">
      <header className="h-[52px] border-b border-[#27272A] bg-[#0C0C0E] px-6 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Network className="w-4 h-4 text-[#FAFAFA]" strokeWidth={1.5} />
          <span className="text-sm font-semibold tracking-tight">FraudNet AI</span>
          <span className="text-xs text-[#71717A]">/</span>
          <span className="text-xs text-[#A1A1AA]">CSV Ingestion</span>
        </div>

        <div className="flex items-center gap-3">
          {canReturnToWorkspace && (
            <button
              type="button"
              onClick={onReturnToWorkspace}
              className="rounded-md border border-[#27272A] bg-[#111113] px-3 py-1.5 text-xs font-medium text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#18181B] cursor-pointer"
            >
              Back to Workspace
            </button>
          )}
          <span className="text-xs text-[#A1A1AA] font-mono">{investigator?.name || 'Investigator'}</span>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#27272A] bg-[#111113] px-2.5 py-1.5 text-xs text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#18181B] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" strokeWidth={1.5} />
            Sign Out
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-6 py-10 space-y-6">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold tracking-tight text-[#FAFAFA]">Upload Transaction Dataset</h1>
          <p className="text-xs text-[#A1A1AA]">
            Upload a canonical CSV file (`transaction_id`, `timestamp`, `source_account`, `destination_account`, `amount`, `currency`) or load the illustrative sample dataset.
          </p>
        </div>

        {networkError && (
          <ErrorBanner
            title="Backend Connection Unavailable"
            message={networkError}
            onDismiss={() => setNetworkError('')}
          />
        )}

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`rounded-md border border-dashed p-8 text-center transition-colors ${
            dragging
              ? 'border-[#3B82F6] bg-[#18181B]'
              : 'border-[#27272A] bg-[#111113] hover:border-[#3F3F46]'
          }`}
        >
          <div className="mx-auto w-10 h-10 rounded-md border border-[#27272A] bg-[#18181B] flex items-center justify-center mb-3">
            <Upload className="w-4 h-4 text-[#FAFAFA]" strokeWidth={1.5} />
          </div>
          <p className="text-sm font-medium text-[#FAFAFA]">Drop transaction CSV here, or browse local files</p>
          <p className="text-xs text-[#71717A] mt-1">Validates schema, timestamps, duplicate IDs, and positive amounts</p>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <label className="cursor-pointer inline-flex items-center gap-2 rounded-md border border-[#FAFAFA] bg-[#FAFAFA] px-4 py-2 text-xs font-semibold text-[#09090B] hover:bg-[#E4E4E7] transition-colors">
              <FileSpreadsheet className="w-3.5 h-3.5" strokeWidth={1.5} />
              Select CSV File
              <input
                type="file"
                accept=".csv"
                className="hidden"
                onChange={(e) => processFile(e.target.files?.[0])}
              />
            </label>

            <button
              type="button"
              onClick={onLoadMock}
              className="inline-flex items-center gap-2 rounded-md border border-[#27272A] bg-[#18181B] px-4 py-2 text-xs font-medium text-[#FAFAFA] hover:bg-[#27272A] transition-colors cursor-pointer"
            >
              <Database className="w-3.5 h-3.5 text-[#A1A1AA]" strokeWidth={1.5} />
              Load Sample Dataset (Mock)
            </button>
          </div>
        </div>

        {uploading && (
          <div className="rounded-md border border-[#27272A] bg-[#111113] p-5 space-y-3">
            <div className="flex items-center gap-3">
              <GhostLoader />
              <div>
                <p className="text-xs font-medium text-[#FAFAFA]">Validating CSV schema...</p>
                <p className="text-[11px] text-[#71717A]">Checking required fields, amounts, and ISO timestamps</p>
              </div>
            </div>
            <SkeletonBlock className="h-10 w-full" />
          </div>
        )}

        {uploadResult && !uploading && (
          <section className="rounded-md border border-[#27272A] bg-[#111113] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <CheckCircle2
                  className={`w-4 h-4 ${hasAcceptedRows ? 'text-[#3B82F6]' : 'text-[#71717A]'}`}
                  strokeWidth={1.5}
                />
                <span className="text-sm font-semibold text-[#FAFAFA]">{uploadResult.fileName}</span>
              </div>

              <div className="flex items-center gap-2 text-xs font-mono tabular-nums">
                <span className="rounded-md border border-[#334155] bg-[rgba(148,163,184,0.08)] px-2.5 py-1 text-[#FAFAFA]">
                  Accepted: {uploadResult.accepted_count}
                </span>
                <span className="rounded-md border border-[#7F1D1D] bg-[rgba(239,68,68,0.10)] px-2.5 py-1 text-[#F87171]">
                  Rejected: {uploadResult.rejected_count}
                </span>
              </div>
            </div>

            {uploadResult.rejected_rows?.length > 0 && (
              <ErrorAlertCard
                heading={`${uploadResult.rejected_rows.length} row(s) failed canonical CSV validation`}
                items={uploadResult.rejected_rows
                  .slice(0, 6)
                  .map((r) => `Row ${r.row} (${r.transaction_id || 'no ID'}): ${(r.errors || []).join('; ')}`)}
              />
            )}

            {isEmptyDataset && (
              <EmptyState
                title="No transaction rows found"
                description="This CSV contains headers only and 0 valid transactions. Upload a populated CSV or load the sample mock dataset to continue."
              />
            )}

            {hasAcceptedRows && (
              <div className="pt-2 border-t border-[#27272A] flex items-center justify-between gap-4">
                <p className="text-xs text-[#A1A1AA]">
                  Dataset validated and ready for network analysis.
                </p>
                <FancyButton onClick={() => onUploadSuccess(uploadResult)}>
                  Continue to Dashboard
                  <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                </FancyButton>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
