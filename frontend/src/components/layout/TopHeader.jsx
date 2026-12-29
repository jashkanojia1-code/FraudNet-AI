import { Menu, Play, Upload } from 'lucide-react';
import FancyButton from '../FancyButton';

export default function TopHeader({
  title,
  rowCount,
  dataMode,
  onOpenUpload,
  onRunDetection,
  loading,
  onOpenMobileMenu,
}) {
  const isMock = dataMode === 'mock';

  return (
    <header className="h-[50px] shrink-0 border-b border-[var(--border-subtle)] bg-[var(--bg-shell)] px-4 md:px-6 flex items-center justify-between gap-3">
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="motion-press md:hidden rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          aria-label="Open navigation"
        >
          <Menu className="w-4 h-4" strokeWidth={1.5} />
        </button>
        <div className="flex items-center gap-2 text-xs min-w-0">
          <span className="text-[var(--text-muted)] hidden sm:inline">FraudNet AI</span>
          <span className="text-[var(--text-muted)] hidden sm:inline">/</span>
          <h1 className="text-sm font-semibold tracking-tight text-[var(--text-primary)] truncate">
            {title}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        <div className="hidden sm:flex items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-mono tabular-nums">
          <span
            className="w-1.5 h-1.5 rounded-full"
            style={{ backgroundColor: isMock ? 'var(--risk-medium-text)' : '#3B82F6' }}
          />
          <span className="text-[var(--text-primary)]">{rowCount} rows</span>
          <span className="text-[var(--text-muted)]">·</span>
          <span className="text-[var(--text-secondary)]">{isMock ? 'Illustrative Mock' : 'Live API'}</span>
        </div>

        <button
          type="button"
          onClick={onOpenUpload}
          className="motion-press inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] hover:border-[var(--border-hover)] cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5 text-[var(--text-secondary)]" strokeWidth={1.5} />
          <span className="hidden sm:inline">Upload CSV</span>
        </button>

        <FancyButton onClick={onRunDetection} disabled={loading}>
          <Play className="w-3 h-3" strokeWidth={1.5} />
          {loading ? 'Running...' : 'Run Detection'}
        </FancyButton>
      </div>
    </header>
  );
}
