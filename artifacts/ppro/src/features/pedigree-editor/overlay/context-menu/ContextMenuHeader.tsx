import { Palette } from "lucide-react";
import { TypeIcon } from "./MenuParts";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";

/** The top strip of the menu: the node's name and link summary, or the number of selected nodes. */
export function ContextMenuHeader({
  ctxNode,
  isMultiSelect,
  selectedCount,
  contextSummary,
}: {
  ctxNode: PedigreeNode;
  isMultiSelect: boolean;
  selectedCount: number | undefined;
  contextSummary: string;
}) {
  if (isMultiSelect) {
    return (
      <div className="px-3 py-2 border-b border-border sticky top-0 bg-popover z-10">
        <div className="flex items-center gap-2">
          <Palette className="w-3.5 h-3.5 text-primary flex-shrink-0" />
          <div>
            <div className="text-xs font-semibold text-foreground">
              Multiple Selection
            </div>
            <div className="text-[10px] text-muted-foreground mt-0.5">
              {selectedCount} individuals selected
            </div>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="px-3 py-2 border-b border-border sticky top-0 bg-popover z-10">
      <div className="flex items-center gap-2">
        <TypeIcon type={ctxNode.type} />
        <div>
          <div className="text-xs font-medium capitalize text-foreground">
            {ctxNode.label || ctxNode.type}
          </div>
          {contextSummary && (
            <div className="text-xs text-muted-foreground mt-0.5">{contextSummary}</div>
          )}
        </div>
      </div>
    </div>
  );
}
