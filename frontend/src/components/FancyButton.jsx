import styled from 'styled-components';

export default function FancyButton({ children, onClick, disabled, type = 'button' }) {
  return (
    <StyledWrapper>
      <button type={type} className="button motion-press" onClick={onClick} disabled={disabled}>
        <span className="btn-txt">{children}</span>
      </button>
    </StyledWrapper>
  );
}

const StyledWrapper = styled.div`
  .button {
    height: 36px;
    padding: 0 14px;
    background-color: var(--accent-bg);
    cursor: pointer;
    border: 1px solid var(--accent-bg);
    border-radius: 6px;
    color: var(--accent-fg);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
  }
  .button:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
  .btn-txt {
    font-weight: 600;
    font-size: 12px;
    letter-spacing: -0.01em;
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .button:hover:not(:disabled) {
    opacity: 0.9;
  }
`;
