import { Component, type ReactNode } from 'react';

interface Props {
  fallback: ReactNode;
  children: ReactNode;
}

interface State {
  failed: boolean;
}

/** Keeps a crashing sub-app from taking down the hub (ADR 0001). */
export class AppErrorBoundary extends Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error('Sub-app crashed:', error);
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
