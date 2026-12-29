import styled from 'styled-components';

export default function FancyButton({ children, onClick, disabled, type = 'button' }) {
  return (
    <StyledWrapper>
      <button type={type} className="button" onClick={onClick} disabled={disabled}>
        <span className="btn-txt">{children}</span>
      </button>
    </StyledWrapper>
  );
}

const StyledWrapper = styled.div`
  .button {
    height: 36px;
    padding: 0 14px;
    background-color: #fafafa;
    cursor: pointer;
    border: 1px solid #fafafa;
    border-radius: 6px;
    color: #09090b;
    transition: background-color 0.15s ease, border-color 0.15s ease;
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
  }
  .button:hover:not(:disabled) {
    background-color: #e4e4e7;
    border-color: #e4e4e7;
  }
`;
