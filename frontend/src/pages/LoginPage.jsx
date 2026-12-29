import { Network, ShieldCheck, Users } from 'lucide-react';
import LoginForm from '../components/LoginForm';
import { getAuthAuditLog, getRegisteredUsers } from '../data/authStore';

export default function LoginPage({ onAuthenticate }) {
  const registeredCount = getRegisteredUsers().length;
  const recentLogCount = getAuthAuditLog().length;

  return (
    <div className="min-h-screen bg-[#09090B] text-[#FAFAFA] flex flex-col justify-between px-4 py-8">
      <div className="max-w-md w-full mx-auto flex-1 flex flex-col justify-center gap-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md border border-[#27272A] bg-[#111113] flex items-center justify-center">
              <Network className="w-4 h-4 text-[#FAFAFA]" strokeWidth={1.5} />
            </div>
            <div>
              <h1 className="text-base font-semibold tracking-tight text-[#FAFAFA]">FraudNet AI</h1>
              <p className="text-xs text-[#71717A]">Financial Transaction Network Intelligence</p>
            </div>
          </div>

          <div className="rounded-md border border-[#27272A] bg-[#111113] px-2.5 py-1 flex items-center gap-1.5 text-[11px] font-mono tabular-nums text-[#A1A1AA]">
            <Users className="w-3 h-3" strokeWidth={1.5} />
            <span>{registeredCount} users</span>
          </div>
        </div>

        <LoginForm embedded onLogin={onAuthenticate} />

        <div className="rounded-md border border-[#27272A] bg-[#111113] px-3.5 py-2.5 flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-[#A1A1AA] shrink-0 mt-0.5" strokeWidth={1.5} />
          <div className="space-y-1">
            <p className="text-xs text-[#71717A] leading-relaxed">
              FraudNet AI surfaces suspicious transaction patterns for human review. Account registrations and sign-in events are recorded locally for investigator traceability.
            </p>
            <p className="text-[11px] font-mono tabular-nums text-[#71717A]">
              Demo login: investigator@fraudnet.ai / fraudnet123 · {recentLogCount} logged session events
            </p>
          </div>
        </div>
      </div>

      <footer className="text-center text-[11px] text-[#71717A] font-mono tabular-nums">
        STEP 1 OF 2 · AUTHENTICATION → CSV INGESTION → WORKSPACE
      </footer>
    </div>
  );
}
