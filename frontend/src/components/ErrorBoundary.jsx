import React from 'react';
import { AlertTriangle, RotateCcw, Home } from 'lucide-react';

/**
 * Robust React Error Boundary Component
 * Catches rendering exceptions in child component tree,
 * logs errors, and renders a safe, themed fallback UI
 * so the entire application shell never crashes to a dark blank screen.
 */
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('ErrorBoundary caught an unhandled React runtime error:', error, errorInfo);
    this.setState({ errorInfo });
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback({
          error: this.state.error,
          resetError: this.handleReset,
        });
      }

      const componentName = this.props.name || 'Component';

      return (
        <div
          style={{
            background: 'rgba(239, 68, 68, 0.08)',
            border: '1px solid rgba(239, 68, 68, 0.35)',
            borderLeft: '4px solid #ef4444',
            borderRadius: '10px',
            padding: '1.5rem',
            margin: '1rem 0',
            color: '#f0f6fc',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.85rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <AlertTriangle size={22} color="#ef4444" style={{ flexShrink: 0 }} />
            <div>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#f87171', margin: 0 }}>
                {componentName} Encountered a Rendering Error
              </h3>
              <p style={{ fontSize: '0.78rem', color: '#cbd5e1', marginTop: '2px' }}>
                The application shell and navigation remain fully active. You can retry this section or reload the dashboard.
              </p>
            </div>
          </div>

          {this.state.error && (
            <div
              style={{
                background: 'rgba(7, 14, 29, 0.75)',
                border: '1px solid rgba(64, 128, 200, 0.25)',
                borderRadius: '6px',
                padding: '0.65rem 0.85rem',
                fontFamily: 'var(--font-mono, monospace)',
                fontSize: '0.74rem',
                color: '#fca5a5',
                overflowX: 'auto',
                whiteSpace: 'pre-wrap',
                maxHeight: '140px',
              }}
            >
              {this.state.error.toString()}
            </div>
          )}

          <div style={{ display: 'flex', gap: '10px', marginTop: '4px' }}>
            <button
              onClick={this.handleReset}
              style={{
                background: 'rgba(0, 210, 255, 0.2)',
                border: '1px solid var(--accent-cyan, #00d2ff)',
                color: 'var(--accent-cyan, #00d2ff)',
                padding: '6px 14px',
                borderRadius: '6px',
                fontSize: '0.78rem',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <RotateCcw size={14} />
              Retry Component
            </button>

            <button
              onClick={this.handleReload}
              style={{
                background: 'rgba(255, 255, 255, 0.08)',
                border: '1px solid rgba(255, 255, 255, 0.2)',
                color: '#ffffff',
                padding: '6px 14px',
                borderRadius: '6px',
                fontSize: '0.78rem',
                fontWeight: 500,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <Home size={14} />
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
