import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Component, type ErrorInfo, type ReactNode } from 'react';

import { Button } from '@/components/ui/button';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallbackTitle?: string;
  onReset?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: null,
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    if (import.meta.env.DEV) {
      console.error('ErrorBoundary caught error:', error, info);
    }
  }

  private handleReset = () => {
    this.setState({ hasError: false, errorMessage: null });
    this.props.onReset?.();
  };

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
          <div className="flex size-10 items-center justify-center rounded-full bg-destructive/15 text-destructive">
            <AlertTriangle size={20} />
          </div>
          <div className="space-y-1">
            <h3 className="m-0 text-base font-semibold">
              {this.props.fallbackTitle ?? 'Something went wrong'}
            </h3>
            <p className="m-0 max-w-md text-xs text-muted-foreground">
              {this.state.errorMessage}
            </p>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={this.handleReset}
          >
            <RotateCcw size={14} />
            <span>Try again</span>
          </Button>
        </div>
      );
    }

    return this.props.children;
  }
}
