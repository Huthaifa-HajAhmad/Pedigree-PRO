import { AlertTriangle, Check, Copy } from "lucide-react";
import { Component, type ReactNode } from "react";
import { getDiagnosticsReport } from "@/lib/diagnostics";

interface Props {
  children: ReactNode;
  pedigreeId: number;
}

interface State {
  hasError: boolean;
  error: Error | null;
  copiedDiagnostics: boolean;
}

export class PedigreeCanvasErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null, copiedDiagnostics: false };
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true, error };
  }

  override componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("[Pedigree PRO] Canvas error:", error, info.componentStack);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null, copiedDiagnostics: false });
  };

  handleCopyDiagnostics = async () => {
    try {
      await navigator.clipboard.writeText(getDiagnosticsReport());
      this.setState({ copiedDiagnostics: true });
      setTimeout(() => {
        this.setState({ copiedDiagnostics: false });
      }, 2000);
    } catch {
      /* clipboard unavailable */
    }
  };

  override render() {
    if (this.state.hasError) {
      return (
        <div className="flex items-center justify-center min-h-dvh bg-background">
          <div className="max-w-md mx-auto p-8 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-destructive/10 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-7 h-7 text-destructive" />
            </div>
            <h1 className="text-lg font-semibold text-foreground">Canvas rendering error</h1>
            <p className="text-sm text-muted-foreground">
              The pedigree canvas encountered an unexpected error. Your drafts have been preserved in local storage.
            </p>
            <details className="text-left">
              <summary className="text-xs text-muted-foreground cursor-pointer select-none hover:text-foreground">
                Technical Details
              </summary>
              <pre className="text-[11px] text-muted-foreground bg-muted border border-border rounded p-3 mt-2 overflow-auto max-h-32 font-mono whitespace-pre-wrap">
                An unexpected canvas rendering error occurred. Technical diagnostics have been logged to the developer
                console.
              </pre>
            </details>
            <div className="flex flex-wrap gap-3 justify-center pt-2">
              <button
                type="button"
                onClick={this.handleReset}
                className="px-4 py-2 text-sm rounded-full border border-border hover:border-primary hover:text-primary transition-colors"
              >
                Try Again
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 text-sm rounded-full bg-action text-action-foreground surface-action hover:bg-action-hover transition-colors"
              >
                Reload App
              </button>
              <button
                type="button"
                onClick={() => {
                  void this.handleCopyDiagnostics();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm rounded-full border border-border hover:border-primary hover:text-primary transition-colors"
              >
                {this.state.copiedDiagnostics ? (
                  <>
                    <Check className="w-3.5 h-3.5" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" /> Copy Diagnostics
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
