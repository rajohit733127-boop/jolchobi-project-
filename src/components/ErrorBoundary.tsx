import React from 'react';
import {AlertTriangle, RefreshCw} from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  {children: React.ReactNode},
  ErrorBoundaryState
> {
  constructor(props: {children: React.ReactNode}) {
    super(props);
    this.state = {hasError: false, message: ''};
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let readable = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(readable) as {error?: string; operationType?: string};
      if (parsed && typeof parsed.error === 'string') {
        readable = parsed.error.includes('permission')
          ? 'Your account does not have permission for this cloud action yet. Please verify your email or sign in again.'
          : parsed.error;
      }
    } catch {
      // Keep original message when not structured Firestore JSON
    }
    return {hasError: true, message: readable};
  }

  componentDidCatch(error: Error) {
    console.error('[JolChhobi ErrorBoundary]', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F4FAF5] dark:bg-[#0F1714] p-6">
          <div className="max-w-md w-full rounded-3xl border border-[#DCEAD8] dark:border-[#2A3D35] bg-white dark:bg-[#16221D] p-7 text-center space-y-4 shadow-sm">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-[#FEF3C7] dark:bg-[#33270B] text-[#B45309] dark:text-[#FBBF24] flex items-center justify-center">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="font-display text-xl font-bold text-[#103824] dark:text-[#F6F2E7]">
              Something interrupted JolChhobi
            </h1>
            <p className="text-sm text-[#4E6056] dark:text-[#A3B5AC] leading-relaxed">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-2xl bg-[#146B3A] hover:bg-[#0E512B] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Reload Application</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
