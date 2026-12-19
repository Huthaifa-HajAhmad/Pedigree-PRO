import { AlertTriangle, Download } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ShareFailureNoticeProps {
  message: string;
  onExportFile: () => void;
}

/** Shown when no link could be made. The file is the way to share without the sharing service. */
export function ShareFailureNotice({ message, onExportFile }: ShareFailureNoticeProps) {
  return (
    <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3.5 py-3 space-y-2.5">
      <div className="flex items-start gap-2 text-xs">
        <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-destructive" aria-hidden="true" />
        <div className="space-y-1">
          <p className="font-semibold text-destructive">No link was created</p>
          <p className="text-foreground">{message}</p>
          <p className="text-muted-foreground leading-relaxed">
            You can save a .ppro file and send it yourself. The file is not encrypted and includes earlier versions, so
            only send it in a way your clinic trusts.
          </p>
        </div>
      </div>
      <Button type="button" variant="outline" size="sm" onClick={onExportFile}>
        <Download aria-hidden="true" />
        Save .ppro file
      </Button>
    </div>
  );
}
