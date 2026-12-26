'use client';

import React, { ReactNode, Component, ErrorInfo } from 'react';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    // Log error details server-side
    console.error('ErrorBoundary caught:', error);
    console.error('Error info:', errorInfo);

    // In production, send to monitoring service
    if (typeof window !== 'undefined' && process.env.NODE_ENV === 'production') {
      // Example: Sentry, LogRocket, etc.
      console.log('[ERROR_LOGGING]', {
        message: error.message,
        stack: error.stack,
        component: errorInfo.componentStack,
      });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        this.props.fallback || (
          <div className="error-boundary" role="alert">
            <div className="error-boundary-content">
              <h1>Something went wrong</h1>
              <p>
                We're sorry for the inconvenience. Our team has been notified of this issue.
              </p>
              <button
                className="error-boundary-button"
                onClick={() => window.location.reload()}
              >
                Reload Page
              </button>
              <button
                className="error-boundary-button secondary"
                onClick={() => window.history.back()}
              >
                Go Back
              </button>
            </div>
          </div>
        )
      );
    }

    return this.props.children;
  }
}
