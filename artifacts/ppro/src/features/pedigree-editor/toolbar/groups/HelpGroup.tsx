import { LifeBuoy } from "lucide-react";
import { useState } from "react";
import { HelpCenterDialog } from "@/features/pedigree-editor/toolbar/groups/help/HelpCenterDialog";

export interface HelpGroupProps {
  labelHidden?: boolean;
  children?: React.ReactNode;
}

export function HelpGroup({ labelHidden = false, children }: HelpGroupProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="flex flex-col justify-between h-full flex-shrink-0 px-2 pt-2 pb-2">
      <div className="flex-1 flex items-center gap-1">
        {children}
        <button
          type="button"
          onClick={() => setOpen(true)}
          title="Help & shortcuts"
          aria-label="Help & shortcuts"
          aria-expanded={open}
          className={`flex flex-col items-center gap-1.5 min-w-[44px] min-h-[44px] py-1 rounded text-[11px] leading-tight font-medium transition-colors ${
            open ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-accent hover:text-foreground"
          }`}
        >
          <LifeBuoy className="w-5 h-5" />
          <span>Help</span>
        </button>

        <HelpCenterDialog open={open} onOpenChange={setOpen} />
      </div>
      {!labelHidden && (
        <div className="text-[10px] text-muted-foreground uppercase tracking-wider text-center border-t border-border/40 pt-1">
          System
        </div>
      )}
    </div>
  );
}
