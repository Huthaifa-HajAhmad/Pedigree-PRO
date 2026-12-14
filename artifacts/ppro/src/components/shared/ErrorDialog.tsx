import { AlertTriangle, Check, Copy } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";

interface ErrorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  message?: string;
  error?: Error | null;
  details?: string;
}

export function ErrorDialog({
  open,
  onOpenChange,
  title = "Something went wrong",
  message,
  error,
  details,
}: ErrorDialogProps) {
  const [copied, setCopied] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!open) {
      setCopied(false);
      setShowDetails(false);
    }
  }, [open]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const shortMessage = error?.message
    ? error.message.length > 200
      ? `${error.message.substring(0, 200)}…`
      : error.message
    : null;

  const errorLog = [
    `Title: ${title}`,
    `Message: ${message || "Unknown error"}`,
    error ? `Error: ${error.message}` : "",
    error?.stack ? `Stack:\n${error.stack}` : "",
    details ? `Details:\n${details}` : "",
    `Timestamp: ${new Date().toISOString()}`,
    `User Agent: ${typeof navigator !== "undefined" ? navigator.userAgent : "N/A"}`,
  ]
    .filter(Boolean)
    .join("\n\n");

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(errorLog);
      setCopied(true);
      toast({
        title: "Error log copied",
        description: "Diagnostic details copied to your clipboard.",
      });
      if (copyTimerRef.current !== null) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => {
        setCopied(false);
        copyTimerRef.current = null;
      }, 2000);
    } catch {
      toast({
        title: "Failed to copy",
        description: "Could not access the clipboard.",
        variant: "destructive",
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent hideCloseButton className="max-w-lg">
        <DialogHeader className="pr-0">
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-destructive shrink-0" aria-hidden="true" />
            <span>{title}</span>
          </DialogTitle>
          <DialogDescription>
            {message || "An unexpected error prevented this action from completing."}
          </DialogDescription>
        </DialogHeader>

        {(error || details) && (
          <div className="space-y-3">
            {error && (
              <div className="rounded-lg border border-border bg-muted/60 p-3">
                <p className="text-xs font-mono text-destructive break-words">
                  {showDetails ? error.message : shortMessage}
                </p>
                {error.message && error.message.length > 200 && (
                  <button
                    type="button"
                    onClick={() => setShowDetails((v) => !v)}
                    className="mt-1.5 text-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded cursor-pointer"
                  >
                    {showDetails ? "Show less" : "Show full message"}
                  </button>
                )}
              </div>
            )}

            {details && (
              <div className="rounded-lg border border-border bg-muted/60 p-3">
                <pre className="text-xs font-mono text-muted-foreground whitespace-pre-wrap break-words max-h-32 overflow-y-auto">
                  {details}
                </pre>
              </div>
            )}
          </div>
        )}

        <DialogFooter>
          <Button type="button" onClick={handleCopy} variant="outline" size="sm" disabled={copied}>
            {copied ? (
              <Check className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
            ) : (
              <Copy className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
            )}
            {copied ? "Copied" : "Copy error log"}
          </Button>
          <Button type="button" size="sm" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
