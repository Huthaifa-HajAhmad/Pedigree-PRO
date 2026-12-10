import { AlertTriangle, Check, Copy, RefreshCw } from "lucide-react";
import { Component, type ErrorInfo, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { getDiagnosticsReport } from "@/lib/diagnostics";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  copiedDiagnostics: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null, copiedDiagnostics: false };
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true, error };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[Pedigree PRO] Uncaught error:", error, info.componentStack);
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
      if (this.props.fallback) return this.props.fallback;

      return (
        <div className="flex items-center justify-center h-dvh bg-background">
          <div className="max-w-md text-center p-8">
            <div className="w-14 h-14 rounded-2xl bg-destructive/10 flex items-center justify-center mx-auto mb-5">
              <AlertTriangle className="w-7 h-7 text-destructive" />
            </div>
            <h1 className="text-lg font-semibold text-foreground mb-2">Something went wrong</h1>
            <p className="text-sm text-muted-foreground mb-6 leading-relaxed">
              An unexpected error occurred. Any previously auto-saved drafts have been retained in local storage. Reload
              the app to continue.
            </p>
            <details className="text-left mb-6">
              <summary className="text-xs text-muted-foreground cursor-pointer select-none hover:text-foreground">
                Technical Details
              </summary>
              <pre className="text-[11px] text-muted-foreground bg-muted border border-border rounded-lg p-3 mt-2 overflow-auto max-h-32 font-mono whitespace-pre-wrap">
                An unexpected client-side error occurred. Technical diagnostics have been logged to the developer
                console.
              </pre>
            </details>
            <div className="flex flex-wrap gap-3 justify-center">
              <Button onClick={() => window.location.reload()}>
                <RefreshCw className="w-4 h-4" /> Reload App
              </Button>
              <Button variant="outline" onClick={this.handleReset}>
                Try Again
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  void this.handleCopyDiagnostics();
                }}
              >
                {this.state.copiedDiagnostics ? (
                  <>
                    <Check className="w-4 h-4" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" /> Copy Diagnostics
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
