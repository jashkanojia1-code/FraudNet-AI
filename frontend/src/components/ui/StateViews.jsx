import { AlertCircle, Inbox, X } from 'lucide-react';

export function EmptyState({ icon: Icon = Inbox, title, description, action }) {
  return (
    <div className="rounded-md border border-[#27272A] bg-[#111113] p-8 flex flex-col items-center justify-center text-center gap-3">
      <div className="w-9 h-9 rounded-md border border-[#27272A] bg-[#18181B] flex items-center justify-center text-[#A1A1AA]">
        <Icon className="w-4 h-4" strokeWidth={1.5} />
      </div>
      <div className="space-y-1 max-w-md">
        <h3 className="text-sm font-semibold text-[#FAFAFA] tracking-tight">{title}</h3>
        {description && <p className="text-xs text-[#71717A] leading-relaxed">{description}</p>}
      </div>
      {action && <div className="pt-1">{action}</div>}
    </div>
  );
}

export function ErrorBanner({ title, message, details, onDismiss }) {
  return (
    <div className="rounded-md border border-[#7F1D1D] bg-[rgba(239,68,68,0.10)] px-4 py-3 flex items-start justify-between gap-3">
      <div className="flex items-start gap-2.5">
        <AlertCircle className="w-4 h-4 text-[#F87171] shrink-0 mt-0.5" strokeWidth={1.5} />
        <div className="space-y-1">
          <p className="text-xs font-semibold text-[#F87171]">{title}</p>
          {message && <p className="text-xs text-[#FCA5A5]">{message}</p>}
          {details?.length > 0 && (
            <ul className="list-disc pl-4 text-[11px] font-mono tabular-nums text-[#FCA5A5] space-y-0.5">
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
          className="text-[#F87171] hover:text-[#FAFAFA] p-0.5 cursor-pointer"
          aria-label="Dismiss error"
        >
          <X className="w-3.5 h-3.5" strokeWidth={1.5} />
        </button>
      )}
    </div>
  );
}

export function SkeletonBlock({ className = 'h-24 w-full' }) {
  return <div className={`animate-pulse rounded-md border border-[#27272A] bg-[#18181B] ${className}`} />;
}
