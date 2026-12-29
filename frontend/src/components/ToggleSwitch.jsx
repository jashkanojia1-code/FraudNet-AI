import styled from 'styled-components';

export default function ToggleSwitch({ checked, onChange, label }) {
  return (
    <StyledWrapper>
      <div className="wrap">
        <label className="switch">
          <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
          <span className="slider" />
        </label>
        {label && <span className="lbl">{label}</span>}
      </div>
    </StyledWrapper>
  );
}

const StyledWrapper = styled.div`
  .wrap { display: inline-flex; align-items: center; gap: 8px; }
  .lbl { font-size: 12px; font-weight: 500; color: #a1a1aa; }
  .switch {
    --button-width: 2.5em;
    --button-height: 1.35em;
    --toggle-diameter: 0.95em;
    --button-toggle-offset: calc((var(--button-height) - var(--toggle-diameter)) / 2);
    display: inline-block;
    cursor: pointer;
  }
  .slider {
    display: inline-block;
    width: var(--button-width);
    height: var(--button-height);
    background-color: #18181b;
    border: 1px solid #27272a;
    border-radius: 6px;
    position: relative;
    transition: 0.2s all ease-in-out;
  }
  .slider::after {
    content: "";
    width: var(--toggle-diameter);
    height: var(--toggle-diameter);
    background-color: #a1a1aa;
    border-radius: 4px;
    position: absolute;
    top: calc(var(--button-toggle-offset) - 1px);
    transform: translateX(var(--button-toggle-offset));
    transition: 0.2s all ease-in-out;
  }
  input[type="checkbox"]:checked + .slider {
    background-color: rgba(59, 130, 246, 0.2);
    border-color: #3b82f6;
  }
  input[type="checkbox"]:checked + .slider::after {
    background-color: #fafafa;
    transform: translateX(calc(var(--button-width) - var(--toggle-diameter) - var(--button-toggle-offset) - 2px));
  }
  input[type="checkbox"] { display: none; }
`;
