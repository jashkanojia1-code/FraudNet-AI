import { AlertCircle, Inbox, X } from 'lucide-react';

export function EmptyState({ icon: Icon = Inbox, title, description, action }) {
  return (
    <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 flex flex-col items-center justify-center text-center gap-3">
      <div className="w-9 h-9 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] flex items-center justify-center text-[var(--text-secondary)]">
        <Icon className="w-4 h-4" strokeWidth={1.5} />
      </div>
      <div className="space-y-1 max-w-md">
        <h3 className="text-sm font-semibold text-[var(--text-primary)] tracking-tight">{title}</h3>
        {description && (
          <p className="text-xs text-[var(--text-muted)] leading-relaxed">{description}</p>
        )}
      </div>
      {action && <div className="pt-1">{action}</div>}
    </div>
  );
}

export function ErrorBanner({ title, message, details, onDismiss }) {
  return (
    <div
      className="rounded-md border px-4 py-3 flex items-start justify-between gap-3"
      style={{
        borderColor: 'var(--risk-critical-border)',
        backgroundColor: 'var(--risk-critical-bg)',
      }}
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle
          className="w-4 h-4 shrink-0 mt-0.5"
          style={{ color: 'var(--risk-critical-text)' }}
          strokeWidth={1.5}
        />
        <div className="space-y-1">
          <p className="text-xs font-semibold" style={{ color: 'var(--risk-critical-text)' }}>
            {title}
          </p>
          {message && (
            <p className="text-xs text-[var(--text-secondary)]">{message}</p>
          )}
          {details?.length > 0 && (
            <ul
              className="list-disc pl-4 text-[11px] font-mono tabular-nums space-y-0.5"
              style={{ color: 'var(--risk-critical-text)' }}
            >
              {details.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          )}
        </div>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] p-0.5 cursor-pointer"
          aria-label="Dismiss error"
        >
          <X className="w-3.5 h-3.5" strokeWidth={1.5} />
        </button>
      )}
    </div>
  );
}

export function SkeletonBlock({ className = 'h-24 w-full' }) {
  return (
    <div
      className={`animate-pulse rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] ${className}`}
    />
  );
}
