import React from 'react';
import { BookOpen, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

/** A lazy route chunk that 404s after a new deploy (old page, new hashes). */
function isChunkLoadFailure(message: string): boolean {
  return /dynamically imported module|Loading chunk|Importing a module script failed|error loading dynamically imported module|Failed to fetch/i.test(
    message,
  );
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = { hasError: false, message: '' };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: typeof error?.message === 'string' ? error.message : '' };
  }

  public componentDidCatch(error: Error): void {
    // Keep error details generic in UI while noting type in console for debugging.
    if (typeof console !== 'undefined' && typeof console.error === 'function') {
      console.error('LOG UI error boundary caught:', error.name);
    }
  }

  private handleReset = (): void => {
    // A lazy import that failed once is cached as rejected, so re-rendering
    // cannot recover it: reload and fetch the new bundle instead.
    if (isChunkLoadFailure(this.state.message)) {
      this.handleReload();
      return;
    }
    this.setState({ hasError: false, message: '' });
  };

  private handleReload = (): void => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  public render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-[100svh] flex items-center justify-center p-6 bg-cream-paper text-ink-black">
        <div
          role="alert"
          className="w-full max-w-md rounded-3xl bg-cream-card border border-outline-variant shadow-xl p-7 flex flex-col items-center text-center gap-4"
        >
          <div className="w-12 h-12 rounded-2xl bg-meadow-green/12 text-meadow-green flex items-center justify-center">
            <BookOpen className="w-6 h-6" />
          </div>
          <div className="flex flex-col gap-1.5">
            <h1 className="font-storybook text-2xl font-bold text-ink-black">
              Let’s reopen that page
            </h1>
            <p className="font-friendly text-sm text-on-surface-variant leading-relaxed">
              Something unexpected interrupted this screen. Your saved memories on this device are
              still safe.
            </p>
          </div>
          <div className="w-full flex flex-col sm:flex-row gap-2.5 pt-1">
            <button
              type="button"
              onClick={this.handleReset}
              className="flex-1 min-h-[44px] px-4 rounded-xl bg-meadow-green text-on-meadow-green font-friendly text-sm font-bold inline-flex items-center justify-center gap-2 hover:opacity-95 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Try Again</span>
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="flex-1 min-h-[44px] px-4 rounded-xl bg-surface-low border border-outline-variant text-ink-black font-friendly text-sm font-bold inline-flex items-center justify-center hover:bg-surface-container cursor-pointer"
            >
              Reload App
            </button>
          </div>
        </div>
      </div>
    );
  }
}
