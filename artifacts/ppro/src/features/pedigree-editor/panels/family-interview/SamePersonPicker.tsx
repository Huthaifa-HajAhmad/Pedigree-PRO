import { useMemo, useState } from "react";
import { PedigreeSymbolGlyph } from "./PedigreeSymbolGlyph";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { CanvasData, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { MoveHandle } from "@/features/pedigree-editor/interview-studio/MoveHandle";
import {
  deriveRoleLabelMap,
  getInterviewClinicalStatus,
} from "@/features/pedigree-editor/interview-studio/interview-status";
import { mergeNodes } from "@/features/pedigree-editor/utils/merge-nodes";
import { createNodeMergeValidator } from "@/features/pedigree-editor/utils/merge-validation";
import { computeAutoLabels } from "@/lib/pedigree-labels";

export interface SamePersonPickerProps {
  canvas: CanvasData;
  node: PedigreeNode;
  onUpdateCanvas: (updater: (prev: CanvasData) => CanvasData) => void;
  onSelectNode?: (nodeId: string) => void;
}

export function SamePersonPicker({ canvas, node, onUpdateCanvas, onSelectNode }: SamePersonPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const candidates = useMemo(() => {
    if (!open) return [];
    const validateCandidate = createNodeMergeValidator(canvas, node.id);
    const roles = deriveRoleLabelMap(canvas);
    const autoLabels = computeAutoLabels(canvas.nodes, canvas.edges);
    const q = query.trim().toLowerCase();
    return canvas.nodes
      .filter((n) => n.id !== node.id && !n.isPlaceholder)
      .map((candidate) => ({
        candidate,
        displayName: candidate.label?.trim() || roles.get(candidate.id) || "Relative",
        autoLabel: autoLabels.get(candidate.id) ?? "",
        validation: validateCandidate(candidate.id),
      }))
      .filter(
        ({ candidate, displayName, autoLabel }) =>
          !q ||
          displayName.toLowerCase().includes(q) ||
          autoLabel.toLowerCase().includes(q) ||
          candidate.id.toLowerCase().includes(q),
      );
  }, [open, canvas, node.id, query]);

  if (node.isPlaceholder) return null;

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setQuery("");
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          data-testid="button-same-person"
          className="min-h-[44px] w-full px-3 rounded-md border border-border bg-card text-xs font-medium text-left hover:bg-accent"
        >
          Same person as…
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 p-3 space-y-2" onKeyDown={(e) => e.stopPropagation()}>
        <MoveHandle label="person picker" />
        <div className="text-xs font-semibold text-foreground">Merge duplicate person</div>
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by role, ID (II-3), or name..."
          aria-label="Search existing person to merge"
          className="min-h-[44px] w-full rounded-md border border-border bg-background px-2.5 text-xs"
        />
        <div className="max-h-52 overflow-y-auto space-y-1">
          {candidates.length === 0 ? (
            <div className="text-xs text-muted-foreground py-2">No matching people.</div>
          ) : (
            candidates.map(({ candidate, displayName, autoLabel, validation }) => (
              <button
                key={candidate.id}
                type="button"
                disabled={!validation.valid}
                title={validation.reason}
                onClick={() => {
                  onUpdateCanvas((prev) => mergeNodes(prev, node.id, candidate.id));
                  onSelectNode?.(candidate.id);
                  setOpen(false);
                }}
                className="min-h-[44px] w-full px-2.5 py-1.5 rounded-md border border-border bg-card text-left text-xs hover:bg-accent disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <div className="flex items-center gap-2 font-medium">
                  <PedigreeSymbolGlyph
                    type={candidate.type}
                    status={getInterviewClinicalStatus(candidate)}
                    deceased={candidate.deceased}
                    size={15}
                  />
                  <span className="truncate">{displayName}</span>
                  {autoLabel && (
                    <span className="ml-auto text-[11px] font-mono text-muted-foreground tabular-nums">
                      {autoLabel}
                    </span>
                  )}
                </div>
                {!validation.valid && validation.reason && (
                  <div className="mt-1 text-[11px] text-muted-foreground leading-snug">{validation.reason}</div>
                )}
              </button>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
