// The red notice under the share form that says why a link could not be made, and what to do about it.
import { AlertTriangle } from "lucide-react";

export function ShareErrorNotice({ detail }: { detail: { reason: string; hint: string } }) {
  return (
    <div className="flex items-start gap-2 px-3 py-2 rounded-lg border border-destructive/30 bg-destructive/5">
      <AlertTriangle className="w-3.5 h-3.5 text-destructive mt-0.5 flex-shrink-0" />
      <div className="text-xs text-destructive">
        <p className="font-bold">{detail.reason}</p>
        <p className="text-muted-foreground mt-0.5">{detail.hint}</p>
      </div>
    </div>
  );
}
