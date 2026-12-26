import { Component, type ReactNode } from 'react';

interface StageErrorBoundaryProps {
  onError: () => void;
  children: ReactNode;
}

// Works like try/catch for a part of the page. Without it, one error in the
// 3D view makes React remove the whole page and leave it blank.
export class StageErrorBoundary extends Component<StageErrorBoundaryProps, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
