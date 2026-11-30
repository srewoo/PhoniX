import { Component, type ErrorInfo, type ReactNode } from 'react';
import type { Diagnostics } from '@phonix/core';
import { Button } from './Button';

interface Props { readonly diagnostics: Diagnostics; readonly onReset: () => void; readonly children: ReactNode }

export class ErrorBoundary extends Component<Props, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  override componentDidCatch(error: Error, info: ErrorInfo) {
    void this.props.diagnostics.record('ui-error', `${error.message} ${info.componentStack?.slice(0, 200) ?? ''}`);
  }
  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="screen screen--centre">
        <h1>The owl is tidying up</h1>
        <p>Something went a bit wobbly. Your progress is safe.</p>
        <Button variant="primary" onClick={() => { this.setState({ failed: false }); this.props.onReset(); }}>Back to the map</Button>
      </main>
    );
  }
}
