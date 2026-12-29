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
    color: #a1a1aa;
  }
  input[type="checkbox"] { display: none; }
  .checkmark {
    width: 16px;
    height: 16px;
    border: 1px solid #3f3f46;
    background-color: #09090b;
    border-radius: 4px;
    display: flex;
    align-items: center;
    justify-content: center;
    margin-right: 6px;
    transition: background-color 0.15s, border-color 0.15s;
  }
  .checkmark::before {
    content: "\\2713";
    font-size: 11px;
    color: transparent;
  }
  input[type="checkbox"]:checked + .checkmark {
    background-color: #fafafa;
    border-color: #fafafa;
  }
  input[type="checkbox"]:checked + .checkmark::before { color: #09090b; }
  .cb-label { font-weight: 500; }
`;
