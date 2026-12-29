import { LogOut, Network, Upload, X } from 'lucide-react';
import { WORKSPACE_SECTIONS } from '../../data/navigation';

export default function Sidebar({
  activeSection,
  onSelectSection,
  onOpenUpload,
  investigator,
  onSignOut,
  mobileOpen,
  onCloseMobile,
}) {
  const navContent = (
    <div className="flex flex-col h-full bg-[#0C0C0E] border-r border-[#27272A] w-[228px]">
      <div className="h-[50px] px-4 border-b border-[#27272A] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Network className="w-4 h-4 text-[#FAFAFA]" strokeWidth={1.5} />
          <span className="text-sm font-semibold tracking-tight text-[#FAFAFA]">FraudNet AI</span>
        </div>
        {mobileOpen && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="md:hidden text-[#A1A1AA] hover:text-[#FAFAFA] p-1 cursor-pointer"
            aria-label="Close navigation"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        )}
      </div>

      <div className="flex-1 px-2.5 py-4 space-y-6 overflow-y-auto">
        <div className="space-y-1">
          <p className="px-2.5 pb-1 text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
            Workspace
          </p>
          {WORKSPACE_SECTIONS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectSection(item.id);
                  onCloseMobile?.();
                }}
                className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#18181B] text-[#FAFAFA] border border-[#27272A]'
                    : 'text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#18181B]/60 border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="space-y-1 pt-2 border-t border-[#27272A]">
          <p className="px-2.5 pb-1 text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
            Data Source
          </p>
          <button
            type="button"
            onClick={() => {
              onOpenUpload();
              onCloseMobile?.();
            }}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-xs font-medium text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#18181B]/60 border border-transparent transition-colors cursor-pointer"
          >
            <Upload className="w-4 h-4 shrink-0" strokeWidth={1.5} />
            <span>CSV Upload</span>
          </button>
        </div>
      </div>

      <div className="p-3 border-t border-[#27272A] space-y-2">
        <div className="px-2 py-1.5 rounded-md bg-[#111113] border border-[#27272A]">
          <p className="text-xs font-medium text-[#FAFAFA] truncate">{investigator?.name || 'Investigator'}</p>
          <p className="text-[11px] text-[#A1A1AA] truncate">{investigator?.role || 'Fraud Analyst'}</p>
          <p className="text-[10px] text-[#71717A] truncate font-mono">{investigator?.email || 'session active'}</p>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#27272A] bg-[#111113] text-xs text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#18181B] transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" strokeWidth={1.5} />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden md:block shrink-0">{navContent}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden flex">
          <div className="fixed inset-0 bg-[#09090B]/80" onClick={onCloseMobile} />
          <aside className="relative z-50 h-full">{navContent}</aside>
        </div>
      )}
    </>
  );
}
