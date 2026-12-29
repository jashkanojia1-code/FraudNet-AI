import { useState } from 'react';
import { ArrowRight, CheckCircle2, Database, FileSpreadsheet, LogOut, Moon, Network, Sun, Upload } from 'lucide-react';
import ErrorAlertCard from '../components/ErrorAlertCard';
import FancyButton from '../components/FancyButton';
import GhostLoader from '../components/GhostLoader';
import { EmptyState, ErrorBanner, SkeletonBlock } from '../components/ui/StateViews';
import { useTheme } from '../context/ThemeContext';

const API_BASE = 'http://localhost:5000/api/v1';

export default function UploadPage({
  investigator,
  onUploadSuccess,
  onLoadMock,
  onSignOut,
  canReturnToWorkspace,
  onReturnToWorkspace,
}) {
  const { isDark, toggleTheme } = useTheme();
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
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col">
      <header className="h-[52px] border-b border-[var(--border-subtle)] bg-[var(--bg-shell)] px-6 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Network className="w-4 h-4 text-[var(--text-primary)]" strokeWidth={1.5} />
          <span className="text-sm font-semibold tracking-tight">FraudNet AI</span>
          <span className="text-xs text-[var(--text-muted)]">/</span>
          <span className="text-xs text-[var(--text-secondary)]">CSV Ingestion</span>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={toggleTheme}
            className="motion-press rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-hover)] cursor-pointer"
            aria-label="Toggle theme"
          >
            {isDark ? <Sun className="w-3.5 h-3.5" strokeWidth={1.5} /> : <Moon className="w-3.5 h-3.5" strokeWidth={1.5} />}
          </button>

          {canReturnToWorkspace && (
            <button
              type="button"
              onClick={onReturnToWorkspace}
              className="motion-press rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
            >
              Back to Workspace
            </button>
          )}
          <span className="text-xs text-[var(--text-secondary)] font-mono">
            {investigator?.name || 'Investigator'}
          </span>
          <button
            type="button"
            onClick={onSignOut}
            className="motion-press inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" strokeWidth={1.5} />
            Sign Out
          </button>
        </div>
      </header>

      <main className="motion-enter flex-1 max-w-3xl w-full mx-auto px-6 py-10 space-y-6">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
            Upload Transaction Dataset
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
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
              ? 'border-[#3B82F6] bg-[var(--bg-elevated)]'
              : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-hover)]'
          }`}
        >
          <div className="mx-auto w-10 h-10 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] flex items-center justify-center mb-3">
            <Upload className="w-4 h-4 text-[var(--text-primary)]" strokeWidth={1.5} />
          </div>
          <p className="text-sm font-medium text-[var(--text-primary)]">
            Drop transaction CSV here, or browse local files
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Validates schema, timestamps, duplicate IDs, and positive amounts
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <label className="motion-press cursor-pointer inline-flex items-center gap-2 rounded-md border border-[var(--accent-bg)] bg-[var(--accent-bg)] px-4 py-2 text-xs font-semibold text-[var(--accent-fg)] hover:opacity-90">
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
              className="motion-press inline-flex items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-hover)] cursor-pointer"
            >
              <Database className="w-3.5 h-3.5 text-[var(--text-secondary)]" strokeWidth={1.5} />
              Load Sample Dataset (Mock)
            </button>
          </div>
        </div>

        {uploading && (
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
            <div className="flex items-center gap-3">
              <GhostLoader />
              <div>
                <p className="text-xs font-medium text-[var(--text-primary)]">Validating CSV schema...</p>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Checking required fields, amounts, and ISO timestamps
                </p>
              </div>
            </div>
            <SkeletonBlock className="h-10 w-full" />
          </div>
        )}

        {uploadResult && !uploading && (
          <section className="motion-enter rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <CheckCircle2
                  className="w-4 h-4"
                  style={{ color: hasAcceptedRows ? '#3B82F6' : 'var(--text-muted)' }}
                  strokeWidth={1.5}
                />
                <span className="text-sm font-semibold text-[var(--text-primary)]">
                  {uploadResult.fileName}
                </span>
              </div>

              <div className="flex items-center gap-2 text-xs font-mono tabular-nums">
                <span
                  className="rounded-md border px-2.5 py-1 text-[var(--text-primary)]"
                  style={{
                    borderColor: 'var(--risk-normal-border)',
                    backgroundColor: 'var(--risk-normal-bg)',
                  }}
                >
                  Accepted: {uploadResult.accepted_count}
                </span>
                <span
                  className="rounded-md border px-2.5 py-1"
                  style={{
                    borderColor: 'var(--risk-critical-border)',
                    backgroundColor: 'var(--risk-critical-bg)',
                    color: 'var(--risk-critical-text)',
                  }}
                >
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
              <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between gap-4">
                <p className="text-xs text-[var(--text-secondary)]">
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
