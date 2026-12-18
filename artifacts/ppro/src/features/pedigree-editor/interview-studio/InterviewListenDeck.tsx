import { Check } from "lucide-react";
import { useMemo, useRef } from "react";
import { InterviewListenMorePopover } from "./InterviewListenMorePopover";
import { getUnaskedSiblingIds } from "./interview-batch-mutations";
import { deriveRoleLabelMap, getInterviewClinicalStatus } from "./interview-status";
import type { CanvasData, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { AgeKeypadPopover } from "@/features/pedigree-editor/panels/family-interview/AgeKeypadPopover";
import { FeatureChipsEditor } from "@/features/pedigree-editor/panels/family-interview/FeatureChipsEditor";
import { PedigreeSymbolGlyph } from "@/features/pedigree-editor/panels/family-interview/PedigreeSymbolGlyph";
import {
  SexPillsGroup,
  ClinicalStatusGroup,
} from "@/features/pedigree-editor/panels/family-interview/PersonRowStatusControls";
import {
  getPartnersForNode,
  getSiblingsForNode,
} from "@/features/pedigree-editor/panels/family-interview/panel-helpers";

export interface InterviewListenDeckProps {
  canvas: CanvasData;
  selectedNode: PedigreeNode;
  autoLabel?: string;
  onUpdateNode: (
    nodeId: string,
    updater: (node: PedigreeNode) => PedigreeNode,
    opts?: { skipHistory?: boolean },
  ) => void;
  onUpdateCanvas: (updater: (prev: CanvasData) => CanvasData) => void;
  onSelectNode: (nodeId: string) => void;
  onClearUnaskedSiblings: (sourceId: string) => void;
  onOpenAdvanced: () => void;
  onMarkAsTwins?: (nodeIds: string[], twinType: "m" | "d") => void;
  onUnmarkTwins?: (nodeIds: string[]) => void;
}

/**
 * Listen-mode body inside the Studio Flight Deck: active person ink stamps,
 * Age keypad, Healthy Sibship Wave, offline HPO chips, More/Merge popover,
 */
export function InterviewListenDeck({
  canvas,
  selectedNode,
  autoLabel,
  onUpdateNode,
  onUpdateCanvas,
  onSelectNode,
  onClearUnaskedSiblings,
  onOpenAdvanced,
  onMarkAsTwins,
  onUnmarkTwins,
}: InterviewListenDeckProps) {
  const roles = useMemo(() => deriveRoleLabelMap(canvas), [canvas]);
  const partners = useMemo(() => getPartnersForNode(canvas, selectedNode.id), [canvas, selectedNode.id]);
  const siblings = useMemo(() => getSiblingsForNode(canvas, selectedNode.id), [canvas, selectedNode.id]);
  const unaskedSibs = useMemo(() => getUnaskedSiblingIds(canvas, selectedNode.id), [canvas, selectedNode.id]);
  const clinicalStatus = getInterviewClinicalStatus(selectedNode);
  const roleLabel = roles.get(selectedNode.id) || "Relative";
  const askSex = selectedNode.proband && selectedNode.type === "unknown" && !selectedNode.interview?.sexUnknown;
  const nameBurstRef = useRef<{ active: boolean; lastAt: number }>({ active: false, lastAt: 0 });

  return (
    <div className="space-y-2.5 @max-[600px]:space-y-5 @max-[600px]:pt-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <PedigreeSymbolGlyph
            type={selectedNode.type}
            status={clinicalStatus}
            deceased={selectedNode.deceased}
            proband={selectedNode.proband}
            size={26}
          />
          {autoLabel && <span className="text-xs font-mono text-muted-foreground tabular-nums">{autoLabel}</span>}
          <input
            aria-label="Person name or label"
            value={selectedNode.label}
            placeholder={roleLabel}
            title="Edit name or label"
            onChange={(e) => {
              const now = Date.now();
              const skipHistory = nameBurstRef.current.active && now - nameBurstRef.current.lastAt < 800;
              nameBurstRef.current = { active: true, lastAt: now };
              onUpdateNode(
                selectedNode.id,
                (n) => ({ ...n, label: e.target.value, isPlaceholder: false }),
                skipHistory ? { skipHistory: true } : undefined,
              );
            }}
            onBlur={() => {
              nameBurstRef.current.active = false;
            }}
            className="min-w-[8rem] flex-1 max-w-52 min-h-11 rounded-sm border-b border-transparent text-lg font-semibold bg-transparent hover:border-border focus:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {unaskedSibs.length >= 2 && (
            <button
              type="button"
              data-testid="button-clear-unasked-siblings"
              onClick={() => onClearUnaskedSiblings(selectedNode.id)}
              className="min-h-[44px] min-w-[44px] px-3 rounded-full border border-primary bg-accent text-accent-foreground text-xs font-semibold flex items-center gap-1.5 hover:bg-primary hover:text-primary-foreground transition-colors active:scale-[0.97]"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Mark {unaskedSibs.length} sibs unaffected</span>
            </button>
          )}
          <div className="min-w-[9.5rem]">
            <AgeKeypadPopover
              age={selectedNode.age ?? ""}
              deceased={selectedNode.deceased}
              ageUnknown={Boolean(selectedNode.interview?.ageUnknown)}
              onChange={(patch) =>
                onUpdateNode(selectedNode.id, (n) => ({
                  ...n,
                  isPlaceholder: false,
                  ...(patch.age !== undefined ? { age: patch.age } : {}),
                  ...(patch.deceased !== undefined ? { deceased: patch.deceased } : {}),
                  interview: {
                    ...n.interview,
                    ...(patch.ageUnknown !== undefined ? { ageUnknown: patch.ageUnknown } : {}),
                  },
                }))
              }
            />
          </div>
          <InterviewListenMorePopover
            canvas={canvas}
            selectedNode={selectedNode}
            partners={partners}
            siblings={siblings}
            onUpdateNode={onUpdateNode}
            onUpdateCanvas={onUpdateCanvas}
            onSelectNode={onSelectNode}
            onOpenAdvanced={onOpenAdvanced}
            onMarkAsTwins={onMarkAsTwins}
            onUnmarkTwins={onUnmarkTwins}
          />
        </div>
      </div>

      <div className="grid gap-4 @min-[620px]:grid-cols-[0.85fr_1.2fr]">
        <div className="space-y-2">
          <p className={askSex ? "text-base font-semibold text-primary" : "text-sm font-semibold"}>
            {askSex ? "What is the proband’s sex?" : "Sex"}
          </p>
          <SexPillsGroup node={selectedNode} onUpdateNode={onUpdateNode} />
        </div>
        <div className="space-y-2 @min-[620px]:[&>div]:grid-cols-4">
          <p className="text-sm font-semibold">Clinical status</p>
          <ClinicalStatusGroup
            node={selectedNode}
            isStatusUnknown={clinicalStatus === "unknown"}
            onUpdateNode={onUpdateNode}
          />
        </div>
      </div>
      <div>
        <FeatureChipsEditor
          node={selectedNode}
          familyFeatureChips={canvas.familyFeatureChips ?? []}
          onUpdateNode={onUpdateNode}
          onUpdateCanvas={onUpdateCanvas}
        />
      </div>
    </div>
  );
}
