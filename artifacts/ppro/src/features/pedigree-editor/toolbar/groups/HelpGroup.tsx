import { LifeBuoy } from "lucide-react";
import { lazy, Suspense, useState } from "react";
import type { TabId } from "./help/help-data";
import { searchHelp } from "./help/help-search";
import { useShortcutTester } from "./help/use-shortcut-tester";
import { useOpenedOnce } from "./use-opened-once";
import { Dialog, DialogTrigger } from "@/components/ui/dialog";
import { useDraggable } from "@/hooks/use-draggable";

// The help dialog's window loads the first time the dialog opens.
const HelpDialogContent = lazy(() =>
  import("./help/HelpDialogContent").then((m) => ({ default: m.HelpDialogContent })),
);

interface HelpGroupProps {
  labelHidden?: boolean;
  children?: React.ReactNode;
}

export function HelpGroup({ labelHidden = false, children }: HelpGroupProps) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<TabId>("features");
  const [searchQuery, setSearchQuery] = useState("");
  const { position, onPointerDown } = useDraggable();
  const tester = useShortcutTester(() => setTab("shortcuts"));
  const results = searchHelp(searchQuery);
  const contentMounted = useOpenedOnce(open);

  return (
    <div className="flex flex-col justify-between h-full flex-shrink-0 px-2 pt-2 pb-2">
      <div className="flex-1 flex items-center gap-1">
        {children}
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <button
              type="button"
              title="Help & shortcuts"
              aria-label="Help & shortcuts"
              className={`flex flex-col items-center gap-1.5 min-w-[44px] min-h-[44px] py-1 rounded text-[11px] leading-tight font-medium transition-colors ${open ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-accent hover:text-foreground"}`}
            >
              <LifeBuoy className="w-5 h-5" />
              <span>Help</span>
            </button>
          </DialogTrigger>
          {contentMounted && (
            <Suspense fallback={null}>
              <HelpDialogContent
                position={position}
                onPointerDown={onPointerDown}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                tab={tab}
                onTabChange={setTab}
                tester={tester}
                results={results}
                onClose={() => setOpen(false)}
              />
            </Suspense>
          )}
        </Dialog>
      </div>
      {!labelHidden && <div className="text-[10px] text-muted-foreground uppercase tracking-wider text-center border-t border-border/40 pt-1">System</div>}
    </div>
  );
}
