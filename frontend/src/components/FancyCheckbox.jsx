import styled from 'styled-components';

export default function FancyCheckbox({ checked, onChange, label }) {
  return (
    <StyledWrapper>
      <label className="custom-checkbox" onClick={(e) => e.stopPropagation()}>
        <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span className="checkmark" />
        {label && <span className="cb-label">{label}</span>}
      </label>
    </StyledWrapper>
  );
}

const StyledWrapper = styled.div`
  .custom-checkbox {
    display: inline-flex;
    align-items: center;
    cursor: pointer;
    user-select: none;
    font-size: 12px;
    color: var(--text-secondary);
  }
  input[type="checkbox"] { display: none; }
  .checkmark {
    width: 16px;
    height: 16px;
    border: 1px solid var(--border-hover);
    background-color: var(--bg-canvas);
    border-radius: 4px;
    display: flex;
    align-items: center;
    justify-content: center;
    margin-right: 6px;
    transition: background-color 150ms cubic-bezier(0.22, 1, 0.36, 1), border-color 150ms ease;
  }
  .checkmark::before {
    content: "\\2713";
    font-size: 11px;
    color: transparent;
  }
  input[type="checkbox"]:checked + .checkmark {
    background-color: var(--accent-bg);
    border-color: var(--accent-bg);
  }
  input[type="checkbox"]:checked + .checkmark::before { color: var(--accent-fg); }
  .cb-label { font-weight: 500; }
`;
