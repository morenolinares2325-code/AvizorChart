"use client";

import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
}

/** Evita que un widget del landing tumbe toda la página. */
export class HomeClientErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[Home]", error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        this.props.fallback ?? (
          <p className="rounded-lg border border-dashed border-[#ddd8c4]/50 px-4 py-3 text-center text-sm text-zinc-500">
            Vista previa no disponible — recarga o revisa que el backend esté activo.
          </p>
        )
      );
    }
    return this.props.children;
  }
}
