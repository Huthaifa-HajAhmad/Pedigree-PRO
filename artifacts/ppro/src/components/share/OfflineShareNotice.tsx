// Warning shown when the share was made as an offline link because the relay was not used, with the reason.
import { AlertTriangle } from "lucide-react";

interface OfflineShareNoticeProps {
  notice: { reason: string; advice: string };
}

export function OfflineShareNotice({ notice }: OfflineShareNoticeProps) {
  return (
    <div role="status" className="flex items-start gap-2 p-3 rounded-lg border border-warning/40 bg-warning/10 text-xs">
      <AlertTriangle className="w-3.5 h-3.5 mt-0.5 flex-shrink-0 text-warning" />
      <div className="space-y-1">
        <p className="font-bold">Offline link: the sharing relay was not used.</p>
        <p>{notice.reason}</p>
        <p className="text-muted-foreground">{notice.advice}</p>
      </div>
    </div>
  );
}
