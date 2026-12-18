import { SlidersHorizontal } from "lucide-react";
import { useRef, useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { CanvasData, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { MoveHandle } from "@/features/pedigree-editor/interview-studio/MoveHandle";
import { RelationshipModalPopover } from "@/features/pedigree-editor/panels/family-interview/RelationshipModalPopover";
import { SamePersonPicker } from "@/features/pedigree-editor/panels/family-interview/SamePersonPicker";
import { countParents } from "@/features/pedigree-editor/panels/family-interview/panel-helpers";

export interface InterviewListenMorePopoverProps {
  canvas: CanvasData;
  selectedNode: PedigreeNode;
  partners: PedigreeNode[];
  siblings: PedigreeNode[];
  onUpdateNode: (
    nodeId: string,
    updater: (node: PedigreeNode) => PedigreeNode,
    opts?: { skipHistory?: boolean },
  ) => void;
  onUpdateCanvas: (updater: (prev: CanvasData) => CanvasData) => void;
  onSelectNode: (nodeId: string) => void;
  onOpenAdvanced: () => void;
  onMarkAsTwins?: (nodeIds: string[], twinType: "m" | "d") => void;
  onUnmarkTwins?: (nodeIds: string[]) => void;
}

/**
 * Secondary clinical attributes popover for Listen mode (`Carrier`, `Adopted`,
 * `Stillbirth`, sibling-targeted MZ/DZ twins, notes, consanguinity branch, merge).
 */
export function InterviewListenMorePopover({
  canvas,
  selectedNode,
  partners,
  siblings,
  onUpdateNode,
  onUpdateCanvas,
  onSelectNode,
  onOpenAdvanced,
  onMarkAsTwins,
  onUnmarkTwins,
}: InterviewListenMorePopoverProps) {
  const [moreOpen, setMoreOpen] = useState(false);
  const [selectedTwinId, setSelectedTwinId] = useState<string>("");
  const notesBurstRef = useRef<{ active: boolean; lastAt: number }>({ active: false, lastAt: 0 });
  const parentCount = countParents(canvas, selectedNode.id);

  const resolvedTwinId = siblings.some((s) => s.id === selectedTwinId) ? selectedTwinId : (siblings[0]?.id ?? "");
  const twinTarget = siblings.find((s) => s.id === resolvedTwinId) ?? null;
  const isOppositeSex = Boolean(
    twinTarget &&
    ((selectedNode.type === "male" && twinTarget.type === "female") ||
      (selectedNode.type === "female" && twinTarget.type === "male")),
  );

  return (
    <Popover open={moreOpen} onOpenChange={setMoreOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          data-testid="button-more-details"
          className="min-h-[44px] min-w-[44px] px-3 rounded-full border border-border bg-card text-xs font-semibold hover:bg-accent transition-colors active:scale-[0.97]"
        >
          More
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        side="top"
        data-family-panel="true"
        className="w-80 max-h-[65vh] overflow-y-auto p-3 pt-0 space-y-2.5"
        onKeyDown={(e) => e.stopPropagation()}
      >
        <MoveHandle label="details" />
        <div className="text-xs font-semibold text-foreground">Additional clinical details</div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            aria-pressed={selectedNode.carrier}
            onClick={() => onUpdateNode(selectedNode.id, (n) => ({ ...n, carrier: !n.carrier, isPlaceholder: false }))}
            className={`min-h-[44px] rounded-full border text-xs font-medium ${
              selectedNode.carrier
                ? "border-foreground bg-foreground text-background font-semibold"
                : "border-border bg-card hover:bg-accent"
            }`}
          >
            Carrier
          </button>
          <button
            type="button"
            aria-pressed={Boolean(selectedNode.adopted)}
            onClick={() => onUpdateNode(selectedNode.id, (n) => ({ ...n, adopted: !n.adopted, isPlaceholder: false }))}
            className={`min-h-[44px] rounded-full border text-xs font-medium ${
              selectedNode.adopted
                ? "border-foreground bg-foreground text-background font-semibold"
                : "border-border bg-card hover:bg-accent"
            }`}
          >
            Adopted
          </button>
          <button
            type="button"
            aria-pressed={Boolean(selectedNode.stillbirth)}
            onClick={() =>
              onUpdateNode(selectedNode.id, (n) => {
                const next = !n.stillbirth;
                return { ...n, stillbirth: next, deceased: next ? true : n.deceased, isPlaceholder: false };
              })
            }
            className={`min-h-[44px] ${parentCount < 2 || selectedNode.interview?.parentsUnknown ? "" : "col-span-2"} rounded-full border text-xs font-medium ${
              selectedNode.stillbirth
                ? "border-foreground bg-foreground text-background font-semibold"
                : "border-border bg-card hover:bg-accent"
            }`}
          >
            Stillbirth
          </button>
          {(parentCount < 2 || selectedNode.interview?.parentsUnknown) && (
            <button
              type="button"
              data-testid="button-parents-unknown"
              aria-pressed={Boolean(selectedNode.interview?.parentsUnknown)}
              onClick={() =>
                onUpdateNode(selectedNode.id, (n) => ({
                  ...n,
                  isPlaceholder: false,
                  interview: { ...n.interview, parentsUnknown: !n.interview?.parentsUnknown },
                }))
              }
              className={`min-h-[44px] rounded-full border text-xs font-medium ${
                selectedNode.interview?.parentsUnknown
                  ? "border-foreground bg-foreground text-background font-semibold"
                  : "border-border bg-card hover:bg-accent"
              }`}
            >
              Parents unknown
            </button>
          )}
        </div>

        {siblings.length > 0 && onMarkAsTwins && (
          <div className="space-y-1.5">
            {siblings.length > 1 && (
              <select
                aria-label="Select twin sibling"
                value={resolvedTwinId}
                onChange={(e) => setSelectedTwinId(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-border bg-background px-2.5 text-xs text-foreground"
              >
                {siblings.map((sib, idx) => (
                  <option key={sib.id} value={sib.id}>
                    {sib.label?.trim() ||
                      `${sib.type === "female" ? "Sister" : sib.type === "male" ? "Brother" : "Sibling"} ${idx + 1}`}
                  </option>
                ))}
              </select>
            )}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                disabled={isOppositeSex || !resolvedTwinId}
                title={isOppositeSex ? "Monozygotic twins share the same biological sex" : undefined}
                onClick={() => resolvedTwinId && onMarkAsTwins([selectedNode.id, resolvedTwinId], "m")}
                className="min-h-[44px] px-2 rounded-full border border-border bg-card text-xs hover:bg-accent disabled:opacity-45 disabled:pointer-events-none"
              >
                MZ twin
              </button>
              <button
                type="button"
                disabled={!resolvedTwinId}
                onClick={() => resolvedTwinId && onMarkAsTwins([selectedNode.id, resolvedTwinId], "d")}
                className="min-h-[44px] px-2 rounded-full border border-border bg-card text-xs hover:bg-accent disabled:opacity-45 disabled:pointer-events-none"
              >
                DZ twin
              </button>
              {onUnmarkTwins && (
                <button
                  type="button"
                  onClick={() => onUnmarkTwins([selectedNode.id])}
                  className="min-h-[44px] col-span-2 px-2 rounded-full border border-border bg-card text-xs hover:bg-accent"
                >
                  Unmark twin
                </button>
              )}
            </div>
          </div>
        )}

        <textarea
          aria-label="Clinical notes"
          rows={2}
          placeholder="Clinical notes..."
          value={selectedNode.notes ?? ""}
          onChange={(e) => {
            const now = Date.now();
            const skipHistory = notesBurstRef.current.active && now - notesBurstRef.current.lastAt < 800;
            notesBurstRef.current = { active: true, lastAt: now };
            onUpdateNode(
              selectedNode.id,
              (n) => ({
                ...n,
                notes: e.target.value || undefined,
                isPlaceholder: false,
              }),
              skipHistory ? { skipHistory: true } : undefined,
            );
          }}
          onBlur={() => {
            notesBurstRef.current.active = false;
          }}
          className="w-full rounded-md border border-border bg-background p-2.5 text-xs resize-y"
        />
        {partners.map((partner) => (
          <RelationshipModalPopover
            key={partner.id}
            canvas={canvas}
            node={selectedNode}
            partner={partner}
            onUpdateCanvas={onUpdateCanvas}
          />
        ))}
        <SamePersonPicker
          canvas={canvas}
          node={selectedNode}
          onUpdateCanvas={onUpdateCanvas}
          onSelectNode={onSelectNode}
        />
        <button
          type="button"
          data-testid="button-family-advanced"
          onClick={() => {
            setMoreOpen(false);
            onOpenAdvanced();
          }}
          className="min-h-[44px] w-full flex items-center justify-center gap-2 px-3 rounded-full border border-border text-xs font-medium hover:bg-accent"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          Advanced properties
        </button>
      </PopoverContent>
    </Popover>
  );
}
