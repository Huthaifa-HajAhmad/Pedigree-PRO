import { Fragment } from "react";
import { Circle, Diamond, Square, Users, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";

const QUICK_ADD_ACTIONS: Array<{
  label: string;
  types: Array<PedigreeNode["type"]>;
  icon: LucideIcon;
  iconClass: string;
  hoverClass: string;
}> = [
  {
    label: "Brother",
    types: ["male"],
    icon: Square,
    iconClass: "w-3.5 h-3.5 text-sky-500",
    hoverClass: "hover:bg-sky-500/10 hover:text-sky-600 dark:hover:text-sky-400",
  },
  {
    label: "Sister",
    types: ["female"],
    icon: Circle,
    iconClass: "w-3.5 h-3.5 text-pink-500",
    hoverClass: "hover:bg-pink-500/10 hover:text-pink-600 dark:hover:text-pink-400",
  },
  {
    label: "Unknown",
    types: ["unknown"],
    icon: Diamond,
    iconClass: "w-3.5 h-3.5 text-slate-500",
    hoverClass: "hover:bg-slate-500/10 hover:text-slate-600 dark:hover:text-slate-400",
  },
  {
    label: "Mixed Siblings",
    types: ["male", "female"],
    icon: Users,
    iconClass: "w-3.5 h-3.5 text-primary",
    hoverClass: "hover:bg-primary/10 hover:text-primary",
  },
];

/** The "Quick Add Sibling" strip: one button per kind of sibling to stage. */
export function QuickAddBar({ onAdd }: { onAdd: (types: Array<PedigreeNode["type"]>) => void }) {
  return (
    <div className="px-5 py-4 border-b border-border/60 bg-muted/10 lg:border-l lg:border-border/60">
      <h4 className="text-[9px] font-bold text-muted-foreground/60 uppercase tracking-widest mb-3">Quick Add Sibling</h4>
      <div className="inline-flex items-center rounded-lg border border-border bg-background overflow-hidden shadow-xs">
        {QUICK_ADD_ACTIONS.map((action, i) => {
          const Icon = action.icon;
          return (
            <Fragment key={action.label}>
              {i > 0 && <div className="w-px h-4 bg-border/80 shrink-0" />}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onAdd(action.types)}
                className={`flex items-center gap-1.5 text-xs font-semibold h-9 px-4 ${action.hoverClass} transition-all duration-200 active:scale-95 rounded-none border-0`}
              >
                <Icon className={action.iconClass} />
                <span>{action.label}</span>
              </Button>
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}
