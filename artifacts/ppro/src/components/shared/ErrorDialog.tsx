import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Copy, AlertTriangle } from "lucide-react";
import { buildErrorLog, shortenMessage, SHORT_MESSAGE_LENGTH } from "@/components/shared/error-dialog-log";
import { useErrorCopy } from "@/components/shared/use-error-copy";

interface ErrorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  message?: string;
  error?: Error | null;
  details?: string;
}

export function ErrorDialog({ open, onOpenChange, title = "Error Occurred", message, error, details }: ErrorDialogProps) {
  const [showDetails, setShowDetails] = useState(false);

  const userAgent = typeof navigator !== "undefined" ? navigator.userAgent : "N/A";
  const errorLog = buildErrorLog({ title, message, error, details }, new Date().toISOString(), userAgent);
  const { copied, handleCopy } = useErrorCopy(errorLog);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border border-slate-200 dark:border-slate-800 max-w-lg bg-background/95 backdrop-blur-lg shadow-2xl rounded-xl sm:rounded-xl">
        <ErrorHeader title={title} message={message} />

        <div className="space-y-4">
          {error && (
            <ErrorMessageBox
              error={error}
              showDetails={showDetails}
              onToggleDetails={() => setShowDetails(!showDetails)}
            />
          )}

          {details && <ErrorDetailsBox details={details} />}

          <ErrorActions copied={copied} onCopy={handleCopy} onClose={() => onOpenChange(false)} />

          <p className="text-xs text-muted-foreground italic">
            Use the error log to debug the issue or report a bug.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ErrorHeader({ title, message }: { title: string; message?: string }) {
  return (
    <DialogHeader>
      <DialogTitle className="flex items-center gap-2 text-sm uppercase tracking-wider text-destructive">
        <AlertTriangle className="w-4 h-4" />
        {title}
      </DialogTitle>
      {message && (
        <DialogDescription className="text-sm text-foreground">
          {message}
        </DialogDescription>
      )}
    </DialogHeader>
  );
}

/** The error message, shortened until "Show full message" is pressed. */
function ErrorMessageBox({
  error, showDetails, onToggleDetails,
}: {
  error: Error;
  showDetails: boolean;
  onToggleDetails: () => void;
}) {
  return (
    <div className="bg-muted/50 border border-border rounded p-3">
      <p className="text-xs font-mono text-destructive break-all">
        {showDetails ? error.message : shortenMessage(error.message)}
      </p>
      {error.message && error.message.length > SHORT_MESSAGE_LENGTH && (
        <button
          type="button"
          onClick={onToggleDetails}
          className="text-xs text-primary underline mt-1"
        >
          {showDetails ? "Show less" : "Show full message"}
        </button>
      )}
    </div>
  );
}

function ErrorDetailsBox({ details }: { details: string }) {
  return (
    <div className="bg-muted/50 border border-border rounded p-3">
      <pre className="text-xs font-mono text-muted-foreground whitespace-pre-wrap break-all max-h-32 overflow-y-auto">
        {details}
      </pre>
    </div>
  );
}

function ErrorActions({ copied, onCopy, onClose }: { copied: boolean; onCopy: () => void; onClose: () => void }) {
  return (
    <div className="flex gap-2">
      <Button
        onClick={onCopy}
        variant="outline"
        className="flex-1"
        disabled={copied}
      >
        <Copy className="w-4 h-4 mr-2" />
        {copied ? "Copied!" : "Copy Error Log"}
      </Button>
      <Button
        onClick={onClose}
        className="flex-1"
      >
        Close
      </Button>
    </div>
  );
}
