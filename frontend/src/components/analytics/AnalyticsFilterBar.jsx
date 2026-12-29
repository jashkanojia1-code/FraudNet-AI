import { RotateCcw } from 'lucide-react';
import CoolInput from '../CoolInput';

export default function AnalyticsFilterBar({ filters, onChange, onReset }) {
  function setField(key, value) {
    onChange({ ...filters, [key]: value });
  }

  return (
    <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        <CoolInput
          label="Account ID"
          value={filters.accountId}
          onChange={(e) => setField('accountId', e.target.value)}
          placeholder="e.g. ACC_300"
        />

        <div className="flex flex-col gap-1">
          <label htmlFor="adv-risk" className="text-xs font-medium text-[var(--text-secondary)]">
            Risk Level
          </label>
          <select
            id="adv-risk"
            value={filters.riskLevel}
            onChange={(e) => setField('riskLevel', e.target.value)}
            className="h-[34px] rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[#3B82F6]"
          >
            <option value="all">All Risk Tiers</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="normal">Normal / Low</option>
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="adv-pattern" className="text-xs font-medium text-[var(--text-secondary)]">
            Fraud Pattern
          </label>
          <select
            id="adv-pattern"
            value={filters.patternType}
            onChange={(e) => setField('patternType', e.target.value)}
            className="h-[34px] rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[#3B82F6]"
          >
            <option value="all">All Patterns</option>
            <option value="circular_transaction">Circular Transaction</option>
            <option value="layering">Layering</option>
            <option value="rapid_movement">Rapid Movement</option>
            <option value="fan_in">Fan-In</option>
            <option value="fan_out">Fan-Out</option>
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="adv-date-from" className="text-xs font-medium text-[var(--text-secondary)]">
            From Date
          </label>
          <input
            id="adv-date-from"
            type="date"
            value={filters.startDate}
            onChange={(e) => setField('startDate', e.target.value)}
            className="h-[34px] rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-[#3B82F6]"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="adv-date-to" className="text-xs font-medium text-[var(--text-secondary)]">
            To Date
          </label>
          <input
            id="adv-date-to"
            type="date"
            value={filters.endDate}
            onChange={(e) => setField('endDate', e.target.value)}
            className="h-[34px] rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-[#3B82F6]"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="adv-min-amt" className="text-xs font-medium text-[var(--text-secondary)]">
            Min Amount
          </label>
          <input
            id="adv-min-amt"
            type="number"
            min={0}
            step={1000}
            value={filters.minAmount}
            onChange={(e) => setField('minAmount', e.target.value)}
            placeholder="0"
            className="h-[34px] w-24 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs font-mono tabular-nums text-[var(--text-primary)] focus:outline-none focus:border-[#3B82F6]"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="adv-max-amt" className="text-xs font-medium text-[var(--text-secondary)]">
            Max Amount
          </label>
          <input
            id="adv-max-amt"
            type="number"
            min={0}
            step={1000}
            value={filters.maxAmount}
            onChange={(e) => setField('maxAmount', e.target.value)}
            placeholder="Any"
            className="h-[34px] w-24 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs font-mono tabular-nums text-[var(--text-primary)] focus:outline-none focus:border-[#3B82F6]"
          />
        </div>

        <button
          type="button"
          onClick={onReset}
          className="motion-press h-[34px] inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-hover)] cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} />
          Reset
        </button>
      </div>
    </div>
  );
}
