import styled from 'styled-components';

export default function ErrorAlertCard({ heading, items }) {
  return (
    <StyledWrapper>
      <div className="error-alert">
        <div className="flex">
          <div className="flex-shrink-0">
            <svg aria-hidden="true" fill="currentColor" viewBox="0 0 20 20" className="error-svg">
              <path
                clipRule="evenodd"
                fillRule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
              />
            </svg>
          </div>
          <div className="error-prompt-container">
            <p className="error-prompt-heading">{heading}</p>
            {items?.length > 0 && (
              <ul className="error-prompt-list" role="list">
                {items.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </StyledWrapper>
  );
}

const StyledWrapper = styled.div`
  .flex { display: flex; }
  .flex-shrink-0 { flex-shrink: 0; }
  .error-alert {
    border-radius: 6px;
    padding: 0.75rem 1rem;
    background-color: var(--risk-critical-bg);
    border: 1px solid var(--risk-critical-border);
  }
  .error-svg { color: var(--risk-critical-text); width: 1.15rem; height: 1.15rem; margin-top: 1px; }
  .error-prompt-heading { color: var(--risk-critical-text); font-size: 0.8125rem; font-weight: 600; margin: 0; }
  .error-prompt-container { display: flex; flex-direction: column; margin-left: 0.65rem; }
  .error-prompt-list {
    margin-top: 0.35rem;
    padding-left: 1.1rem;
    list-style-type: disc;
    color: var(--risk-critical-text);
    font-size: 0.75rem;
    font-family: "JetBrains Mono", monospace;
    font-variant-numeric: tabular-nums;
  }
`;
