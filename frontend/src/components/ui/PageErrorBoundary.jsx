import { Component } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

export default class PageErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6">
          <div
            className="rounded-md border bg-[var(--bg-surface)] p-5 max-w-xl"
            style={{ borderColor: 'var(--risk-critical-border)' }}
          >
            <div className="flex items-start gap-3">
              <AlertTriangle
                className="w-5 h-5 shrink-0 mt-0.5"
                style={{ color: 'var(--risk-critical-text)' }}
                strokeWidth={1.5}
              />
              <div className="space-y-2">
                <h2 className="text-sm font-semibold text-[var(--text-primary)] tracking-tight">
                  Section Error — {this.props.sectionName || 'Current View'}
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  This section encountered a rendering error. Other sections in the sidebar remain unaffected.
                </p>
                {this.state.error?.message && (
                  <pre
                    className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 text-xs font-mono overflow-x-auto"
                    style={{ color: 'var(--risk-critical-text)' }}
                  >
                    {this.state.error.message}
                  </pre>
                )}
                <button
                  type="button"
                  onClick={() => this.setState({ hasError: false, error: null })}
                  className="motion-press inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-hover)] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} />
                  Reset View
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
