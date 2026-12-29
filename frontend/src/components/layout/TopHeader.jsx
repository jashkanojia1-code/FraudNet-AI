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
    <header className="h-[50px] shrink-0 border-b border-[#27272A] bg-[#0C0C0E] px-4 md:px-6 flex items-center justify-between gap-3">
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="md:hidden rounded-md border border-[#27272A] bg-[#111113] p-1.5 text-[#A1A1AA] hover:text-[#FAFAFA] cursor-pointer"
          aria-label="Open navigation"
        >
          <Menu className="w-4 h-4" strokeWidth={1.5} />
        </button>
        <div className="flex items-center gap-2 text-xs min-w-0">
          <span className="text-[#71717A] hidden sm:inline">FraudNet AI</span>
          <span className="text-[#71717A] hidden sm:inline">/</span>
          <h1 className="text-sm font-semibold tracking-tight text-[#FAFAFA] truncate">{title}</h1>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        <div className="hidden sm:flex items-center gap-2 rounded-md border border-[#27272A] bg-[#111113] px-2.5 py-1 text-[11px] font-mono tabular-nums">
          <span
            className={`w-1.5 h-1.5 rounded-full ${isMock ? 'bg-[#FACC15]' : 'bg-[#3B82F6]'}`}
          />
          <span className="text-[#FAFAFA]">{rowCount} rows</span>
          <span className="text-[#71717A]">·</span>
          <span className="text-[#A1A1AA]">{isMock ? 'Illustrative Mock' : 'Live API'}</span>
        </div>

        <button
          type="button"
          onClick={onOpenUpload}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#27272A] bg-[#111113] px-3 py-1.5 text-xs font-medium text-[#FAFAFA] hover:bg-[#18181B] transition-colors cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5 text-[#A1A1AA]" strokeWidth={1.5} />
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
