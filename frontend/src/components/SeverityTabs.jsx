import styled from 'styled-components';

export default function SeverityTabs({ value, onChange, counts }) {
  const index = value === 'all' ? 0 : value === 'critical' ? 1 : 2;
  return (
    <StyledWrapper $index={index}>
      <div className="tabs">
        <input type="radio" id="sev-all" name="sev-tabs" checked={value === 'all'} onChange={() => onChange('all')} />
        <label className="tab" htmlFor="sev-all">
          All <span className="notification">{counts.all}</span>
        </label>

        <input type="radio" id="sev-critical" name="sev-tabs" checked={value === 'critical'} onChange={() => onChange('critical')} />
        <label className="tab" htmlFor="sev-critical">
          Critical <span className="notification">{counts.critical}</span>
        </label>

        <input type="radio" id="sev-high" name="sev-tabs" checked={value === 'high'} onChange={() => onChange('high')} />
        <label className="tab" htmlFor="sev-high">
          High <span className="notification">{counts.high}</span>
        </label>

        <span className="glider" />
      </div>
    </StyledWrapper>
  );
}

const StyledWrapper = styled.div`
  .tabs {
    display: inline-flex;
    position: relative;
    background-color: var(--bg-canvas);
    border: 1px solid var(--border-subtle);
    padding: 3px;
    border-radius: 6px;
  }
  .tabs * { z-index: 2; }
  input[type="radio"] { display: none; }
  .tab {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    height: 28px;
    width: 88px;
    font-size: 0.75rem;
    color: var(--text-secondary);
    font-weight: 500;
    border-radius: 4px;
    cursor: pointer;
    transition: color 150ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  .notification {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 18px;
    height: 16px;
    padding: 0 4px;
    font-size: 10px;
    font-family: "JetBrains Mono", monospace;
    font-variant-numeric: tabular-nums;
    border-radius: 4px;
    background-color: var(--bg-elevated);
    color: var(--text-secondary);
  }
  input[type="radio"]:checked + label { color: var(--text-primary); }
  input[type="radio"]:checked + label > .notification {
    background-color: var(--border-subtle);
    color: var(--text-primary);
  }
  .glider {
    position: absolute;
    height: 28px;
    width: 88px;
    background-color: var(--bg-elevated);
    border: 1px solid var(--border-subtle);
    z-index: 1;
    border-radius: 4px;
    transition: transform 200ms cubic-bezier(0.22, 1, 0.36, 1);
    transform: translateX(${(p) => p.$index * 100}%);
  }
  @media (prefers-reduced-motion: reduce) {
    .glider, .tab { transition: none; }
  }
`;
