import { LogOut, Moon, Network, Sun, Upload, X } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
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
  const { isDark, setTheme } = useTheme();

  const navContent = (
    <div className="flex flex-col h-full bg-[var(--bg-shell)] border-r border-[var(--border-subtle)] w-[228px]">
      <div className="h-[50px] px-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Network className="w-4 h-4 text-[var(--text-primary)]" strokeWidth={1.5} />
          <span className="text-sm font-semibold tracking-tight text-[var(--text-primary)]">
            FraudNet AI
          </span>
        </div>
        {mobileOpen && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="md:hidden text-[var(--text-secondary)] hover:text-[var(--text-primary)] p-1 cursor-pointer"
            aria-label="Close navigation"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        )}
      </div>

      <div className="flex-1 px-2.5 py-4 space-y-6 overflow-y-auto">
        <div className="space-y-1">
          <p className="px-2.5 pb-1 text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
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
                className={`motion-press w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-xs font-medium cursor-pointer ${
                  isActive
                    ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-subtle)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70 border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="space-y-1 pt-2 border-t border-[var(--border-subtle)]">
          <p className="px-2.5 pb-1 text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Data Source
          </p>
          <button
            type="button"
            onClick={() => {
              onOpenUpload();
              onCloseMobile?.();
            }}
            className="motion-press w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70 border border-transparent cursor-pointer"
          >
            <Upload className="w-4 h-4 shrink-0" strokeWidth={1.5} />
            <span>CSV Upload</span>
          </button>
        </div>
      </div>

      <div className="p-3 border-t border-[var(--border-subtle)] space-y-2.5">
        {/* Segmented Dark / Light Theme Toggle */}
        <div
          className="relative grid grid-cols-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5"
          role="group"
          aria-label="Theme mode"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0.5 bottom-0.5 left-0.5 w-[calc(50%-2px)] rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-transform duration-200"
            style={{
              transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
              transform: isDark ? 'translateX(0%)' : 'translateX(100%)',
            }}
          />
          <button
            type="button"
            onClick={() => setTheme('dark')}
            className={`relative z-10 flex items-center justify-center gap-1.5 py-1.5 text-[11px] font-medium cursor-pointer ${
              isDark ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Moon className="w-3 h-3" strokeWidth={1.5} />
            Dark
          </button>
          <button
            type="button"
            onClick={() => setTheme('light')}
            className={`relative z-10 flex items-center justify-center gap-1.5 py-1.5 text-[11px] font-medium cursor-pointer ${
              !isDark ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Sun className="w-3 h-3" strokeWidth={1.5} />
            Light
          </button>
        </div>

        <div className="px-2 py-1.5 rounded-md bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
          <p className="text-xs font-medium text-[var(--text-primary)] truncate">
            {investigator?.name || 'Investigator'}
          </p>
          <p className="text-[11px] text-[var(--text-secondary)] truncate">
            {investigator?.role || 'Fraud Analyst'}
          </p>
          <p className="text-[10px] text-[var(--text-muted)] truncate font-mono">
            {investigator?.email || 'session active'}
          </p>
        </div>

        <button
          type="button"
          onClick={onSignOut}
          className="motion-press w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] hover:border-[var(--border-hover)] cursor-pointer"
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
          <div className="fixed inset-0 bg-black/50" onClick={onCloseMobile} />
          <aside className="relative z-50 h-full motion-drawer">{navContent}</aside>
        </div>
      )}
    </>
  );
}
