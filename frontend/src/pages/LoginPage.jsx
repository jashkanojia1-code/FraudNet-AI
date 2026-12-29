import { Moon, Network, ShieldCheck, Sun, Users } from 'lucide-react';
import LoginForm from '../components/LoginForm';
import { useTheme } from '../context/ThemeContext';
import { getAuthAuditLog, getRegisteredUsers } from '../data/authStore';

export default function LoginPage({ onAuthenticate }) {
  const { isDark, toggleTheme } = useTheme();
  const registeredCount = getRegisteredUsers().length;
  const recentLogCount = getAuthAuditLog().length;

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col justify-between px-4 py-8">
      <div className="motion-enter max-w-md w-full mx-auto flex-1 flex flex-col justify-center gap-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-center">
              <Network className="w-4 h-4 text-[var(--text-primary)]" strokeWidth={1.5} />
            </div>
            <div>
              <h1 className="text-base font-semibold tracking-tight text-[var(--text-primary)]">
                FraudNet AI
              </h1>
              <p className="text-xs text-[var(--text-muted)]">
                Financial Transaction Network Intelligence
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 flex items-center gap-1.5 text-[11px] font-mono tabular-nums text-[var(--text-secondary)]">
              <Users className="w-3 h-3" strokeWidth={1.5} />
              <span>{registeredCount} users</span>
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              className="motion-press rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-hover)] cursor-pointer"
              aria-label="Toggle theme"
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {isDark ? <Sun className="w-3.5 h-3.5" strokeWidth={1.5} /> : <Moon className="w-3.5 h-3.5" strokeWidth={1.5} />}
            </button>
          </div>
        </div>

        <LoginForm embedded onLogin={onAuthenticate} />

        <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-[var(--text-secondary)] shrink-0 mt-0.5" strokeWidth={1.5} />
          <div className="space-y-1">
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              FraudNet AI surfaces suspicious transaction patterns for human review. Account registrations and sign-in events are recorded locally for investigator traceability.
            </p>
            <p className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
              Demo login: investigator@fraudnet.ai / fraudnet123 · {recentLogCount} logged session events
            </p>
          </div>
        </div>
      </div>

      <footer className="text-center text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
        STEP 1 OF 2 · AUTHENTICATION → CSV INGESTION → WORKSPACE
      </footer>
    </div>
  );
}
