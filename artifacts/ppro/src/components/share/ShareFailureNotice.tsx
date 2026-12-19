import { AlertTriangle, Download, Lock } from "lucide-react";
import { useState } from "react";
import { ProtectFileDialog } from "@/components/shared/ProtectFileDialog";
import { Button } from "@/components/ui/button";

interface ShareFailureNoticeProps {
  message: string;
  onExportFile: (password?: string) => void;
}

/** Shown when no link could be made. The file is the way to share without the sharing service. */
export function ShareFailureNotice({ message, onExportFile }: ShareFailureNoticeProps) {
  const [isProtecting, setIsProtecting] = useState(false);

  return (
    <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3.5 py-3 space-y-2.5">
      <div className="flex items-start gap-2 text-xs">
        <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-destructive" aria-hidden="true" />
        <div className="space-y-1">
          <p className="font-semibold text-destructive">No link was created</p>
          <p className="text-foreground">{message}</p>
          <p className="text-muted-foreground leading-relaxed">
            You can save a .ppro file and send it yourself. It includes earlier versions. Without a password, anyone who
            gets the file can read it.
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" onClick={() => setIsProtecting(true)}>
          <Lock aria-hidden="true" />
          Save with a password
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={() => onExportFile()}>
          <Download aria-hidden="true" />
          Save without a password
        </Button>
      </div>
      <ProtectFileDialog open={isProtecting} onOpenChange={setIsProtecting} onSave={onExportFile} />
    </div>
  );
}
