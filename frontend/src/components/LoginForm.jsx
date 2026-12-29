import { useState } from 'react';
import styled from 'styled-components';
import { registerUser, signInUser } from '../data/authStore';

const ROLES = ['Fraud Analyst', 'Lead Investigator', 'Compliance Reviewer'];

export default function LoginForm({ onClose, onLogin, embedded = false }) {
  const [mode, setMode] = useState('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState(ROLES[0]);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');

  function switchMode(nextMode) {
    setMode(nextMode);
    setError('');
  }

  function fillDemoCredentials() {
    setMode('signin');
    setEmail('investigator@fraudnet.ai');
    setPassword('fraudnet123');
    setError('');
  }

  function handleSubmit(e) {
    e.preventDefault();
    const result =
      mode === 'signin'
        ? signInUser({ email, password })
        : registerUser({ name, email, role, password, confirmPassword });

    if (!result.ok) {
      setError(result.error);
      return;
    }

    setError('');
    onLogin(result.user);
    if (onClose) onClose();
  }

  const formCard = (
    <StyledWrapper>
      <form className="form" onSubmit={handleSubmit}>
        <div className="mode-tabs" role="tablist" aria-label="Authentication mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signin'}
            className={`mode-tab ${mode === 'signin' ? 'active' : ''}`}
            onClick={() => switchMode('signin')}
          >
            Sign In
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            className={`mode-tab ${mode === 'register' ? 'active' : ''}`}
            onClick={() => switchMode('register')}
          >
            Register
          </button>
        </div>

        <div className="header-block">
          <h2>{mode === 'signin' ? 'Investigator Sign In' : 'Create Investigator Account'}</h2>
          <p className="subtitle">
            {mode === 'signin'
              ? 'Sign in with your registered credentials to access FraudNet AI.'
              : 'Register your investigator profile to record session & audit activity.'}
          </p>
        </div>

        {error && <div className="inline-error">{error}</div>}

        {mode === 'register' && (
          <>
            <div className="field">
              <label htmlFor="auth-name">Full Name</label>
              <div className="inputForm">
                <input
                  id="auth-name"
                  type="text"
                  className="input"
                  placeholder="e.g. A. Sharma"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="auth-role">Role</label>
              <div className="inputForm">
                <select
                  id="auth-role"
                  className="input select-input"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </>
        )}

        <div className="field">
          <label htmlFor="auth-email">Work Email</label>
          <div className="inputForm">
            <input
              id="auth-email"
              type="email"
              className="input"
              placeholder="investigator@fraudnet.ai"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="auth-password">Password</label>
          <div className="inputForm">
            <input
              id="auth-password"
              type="password"
              className="input"
              placeholder={mode === 'register' ? 'Minimum 6 characters' : 'Enter your password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
        </div>

        {mode === 'register' && (
          <div className="field">
            <label htmlFor="auth-confirm">Confirm Password</label>
            <div className="inputForm">
              <input
                id="auth-confirm"
                type="password"
                className="input"
                placeholder="Re-enter password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>
          </div>
        )}

        <button type="submit" className="button-submit motion-press">
          {mode === 'signin' ? 'Sign In to Workspace' : 'Create Account & Continue'}
        </button>

        {mode === 'signin' && (
          <button type="button" className="demo-btn motion-press" onClick={fillDemoCredentials}>
            Use Demo Investigator (`investigator@fraudnet.ai`)
          </button>
        )}

        {!embedded && onClose && (
          <button type="button" className="cancel-btn motion-press" onClick={onClose}>
            Cancel
          </button>
        )}
      </form>
    </StyledWrapper>
  );

  if (embedded) return formCard;

  return (
    <Overlay onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()}>{formCard}</div>
    </Overlay>
  );
}

const Overlay = styled.div`
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.55);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 50;
  padding: 16px;
`;

const StyledWrapper = styled.div`
  .form {
    display: flex;
    flex-direction: column;
    gap: 12px;
    background-color: var(--bg-surface);
    border: 1px solid var(--border-subtle);
    padding: 22px;
    width: 100%;
    max-width: 400px;
    min-width: 320px;
    border-radius: 6px;
  }
  .mode-tabs {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 4px;
    padding: 3px;
    background-color: var(--bg-canvas);
    border: 1px solid var(--border-subtle);
    border-radius: 6px;
  }
  .mode-tab {
    height: 30px;
    border: 1px solid transparent;
    border-radius: 4px;
    background: transparent;
    color: var(--text-secondary);
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
    transition: background-color 150ms cubic-bezier(0.22, 1, 0.36, 1),
      color 150ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  .mode-tab.active {
    background-color: var(--bg-elevated);
    border-color: var(--border-subtle);
    color: var(--text-primary);
  }
  .header-block h2 {
    font-size: 16px;
    font-weight: 600;
    color: var(--text-primary);
    letter-spacing: -0.015em;
    margin: 0;
  }
  .subtitle {
    font-size: 12px;
    color: var(--text-muted);
    margin: 4px 0 0;
  }
  .inline-error {
    background: var(--risk-critical-bg);
    border: 1px solid var(--risk-critical-border);
    color: var(--risk-critical-text);
    font-size: 12px;
    padding: 8px 10px;
    border-radius: 6px;
  }
  .field {
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  .field label {
    color: var(--text-secondary);
    font-weight: 500;
    font-size: 12px;
  }
  .inputForm {
    border: 1px solid var(--border-subtle);
    background-color: var(--bg-canvas);
    border-radius: 6px;
    height: 36px;
    display: flex;
    align-items: center;
    padding: 0 10px;
    transition: border-color 150ms ease;
  }
  .input {
    border: none;
    background: transparent;
    color: var(--text-primary);
    width: 100%;
    height: 100%;
    font-size: 13px;
  }
  .select-input option {
    background-color: var(--bg-surface);
    color: var(--text-primary);
  }
  .input::placeholder {
    color: var(--text-muted);
  }
  .input:focus {
    outline: none;
  }
  .inputForm:focus-within {
    border-color: #3b82f6;
  }
  .button-submit {
    margin-top: 4px;
    background-color: var(--accent-bg);
    border: 1px solid var(--accent-bg);
    color: var(--accent-fg);
    font-size: 12px;
    font-weight: 600;
    border-radius: 6px;
    height: 36px;
    width: 100%;
    cursor: pointer;
  }
  .button-submit:hover {
    opacity: 0.92;
  }
  .demo-btn {
    background-color: var(--bg-elevated);
    border: 1px solid var(--border-subtle);
    color: var(--text-secondary);
    font-size: 11px;
    font-family: "JetBrains Mono", monospace;
    border-radius: 6px;
    height: 32px;
    width: 100%;
    cursor: pointer;
  }
  .demo-btn:hover {
    color: var(--text-primary);
    border-color: var(--border-hover);
  }
  .cancel-btn {
    background: transparent;
    border: 1px solid var(--border-subtle);
    color: var(--text-secondary);
    font-size: 12px;
    font-weight: 500;
    border-radius: 6px;
    height: 34px;
    width: 100%;
    cursor: pointer;
  }
  .cancel-btn:hover {
    background-color: var(--bg-elevated);
    color: var(--text-primary);
  }
`;
