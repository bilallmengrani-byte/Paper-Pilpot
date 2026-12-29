import { Component, type ErrorInfo, type ReactNode } from 'react';
import { formatAppError } from '../lib/firebase';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: formatAppError(error),
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Unhandled application error:', error, info.componentStack);
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, message: '' });
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <main
        role="alert"
        className="flex min-h-screen items-center justify-center bg-[var(--pp-bg)] p-6 text-[var(--pp-text-primary)]"
      >
        <section className="w-full max-w-md rounded-xl border border-[var(--pp-border)] bg-[var(--pp-surface)] p-6">
          <p className="text-xs font-semibold tracking-wider text-[var(--pp-danger)] uppercase">
            Something went wrong
          </p>
          <h1 className="mt-2 text-xl font-semibold">PaperPilot could not render this view</h1>
          <p className="mt-2 text-sm text-[var(--pp-text-secondary)]">{this.state.message}</p>
          <button
            type="button"
            onClick={this.handleReset}
            className="mt-5 rounded-lg bg-[var(--pp-accent)] px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90"
          >
            Try again
          </button>
        </section>
      </main>
    );
  }
}
