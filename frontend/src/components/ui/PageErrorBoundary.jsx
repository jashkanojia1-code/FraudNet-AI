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
          <div className="rounded-md border border-[#7F1D1D] bg-[#111113] p-5 max-w-xl">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-[#F87171] shrink-0 mt-0.5" strokeWidth={1.5} />
              <div className="space-y-2">
                <h2 className="text-sm font-semibold text-[#FAFAFA] tracking-tight">
                  Section Error — {this.props.sectionName || 'Current View'}
                </h2>
                <p className="text-xs text-[#A1A1AA]">
                  This section encountered a rendering error. Other sections in the sidebar remain unaffected.
                </p>
                {this.state.error?.message && (
                  <pre className="rounded-md border border-[#27272A] bg-[#09090B] p-2.5 text-xs font-mono text-[#F87171] overflow-x-auto">
                    {this.state.error.message}
                  </pre>
                )}
                <button
                  type="button"
                  onClick={() => this.setState({ hasError: false, error: null })}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#27272A] bg-[#18181B] px-3 py-1.5 text-xs font-medium text-[#FAFAFA] hover:bg-[#27272A] transition-colors cursor-pointer"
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
