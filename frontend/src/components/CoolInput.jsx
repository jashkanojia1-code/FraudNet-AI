import styled from 'styled-components';

export default function CoolInput({ label, value, onChange, placeholder }) {
  return (
    <StyledWrapper>
      <div className="coolinput">
        {label && <label className="text">{label}</label>}
        <input
          type="text"
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          className="input"
        />
      </div>
    </StyledWrapper>
  );
}

const StyledWrapper = styled.div`
  .coolinput {
    display: flex;
    flex-direction: column;
    gap: 4px;
    width: 100%;
    max-width: 280px;
  }
  .coolinput label.text {
    font-size: 0.75rem;
    color: var(--text-secondary);
    font-weight: 500;
  }
  .coolinput input[type="text"].input {
    padding: 7px 10px;
    font-size: 0.8125rem;
    font-family: "JetBrains Mono", monospace;
    border: 1px solid var(--border-subtle);
    border-radius: 6px;
    background: var(--bg-canvas);
    color: var(--text-primary);
    transition: border-color 150ms ease;
  }
  .coolinput input[type="text"].input::placeholder {
    color: var(--text-muted);
  }
  .coolinput input[type="text"].input:focus {
    outline: none;
    border-color: #3b82f6;
  }
`;
