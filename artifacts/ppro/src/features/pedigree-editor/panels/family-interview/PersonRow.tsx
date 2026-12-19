import { SlidersHorizontal } from "lucide-react";
import { memo, type ReactNode } from "react";
import { AgeKeypadPopover } from "./AgeKeypadPopover";
import { FeatureChipsEditor, type FamilyFeatureChip } from "./FeatureChipsEditor";
import { MoreDetailsSection } from "./MoreDetailsSection";
import { PersonRowAddBar } from "./PersonRowAddBar";
import { PersonRowHeader } from "./PersonRowHeader";
import { PersonRowStatusControls } from "./PersonRowStatusControls";
import type { CanvasData, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { getInterviewClinicalStatus } from "@/features/pedigree-editor/interview-studio/interview-status";

export interface PersonRowProps {
  node: PedigreeNode;
  roleLabel: string;
  autoLabel?: string;
  expanded: boolean;
  canvas?: CanvasData;
  partners: PedigreeNode[];
  siblings?: PedigreeNode[];
  parentCount: number;
  familyFeatureChips?: FamilyFeatureChip[];
  rowRef?: (el: HTMLDivElement | null) => void;
  onSelect: (nodeId: string) => void;
  onUpdateNode: (nodeId: string, updater: (node: PedigreeNode) => PedigreeNode) => void;
  onUpdateCanvas?: (updater: (prev: CanvasData) => CanvasData) => void;
  onMarkAsTwins?: (nodeIds: string[], twinType: "m" | "d") => void;
  onUnmarkTwins?: (nodeIds: string[]) => void;
  onAddSibling: (sourceId: string, sex: "female" | "male") => void;
  onAddChild: (sourceId: string, sex?: PedigreeNode["type"], otherPartnerId?: string) => void;
  onAddPartner: (sourceId: string) => void;
  onAddParents: (sourceId: string) => void;
  onOpenAdvanced: () => void;
  featuresSlot?: ReactNode;
  moreSlot?: ReactNode;
}

function PersonRowExpandedBody({ props, isStatusUnknown }: { props: PersonRowProps; isStatusUnknown: boolean }) {
  const { node, canvas, partners, siblings = [], parentCount, familyFeatureChips = [] } = props;

  return (
    <div className="px-3 pb-3 pt-2 border-t border-border/60 space-y-2.5">
      <PersonRowStatusControls node={node} isStatusUnknown={isStatusUnknown} onUpdateNode={props.onUpdateNode} />
      <PersonRowAddBar
        nodeId={node.id}
        partners={partners}
        parentCount={parentCount}
        onAddSibling={props.onAddSibling}
        onAddChild={props.onAddChild}
        onAddPartner={props.onAddPartner}
        onAddParents={props.onAddParents}
      />
      <AgeKeypadPopover
        age={node.age ?? ""}
        deceased={node.deceased}
        ageUnknown={Boolean(node.interview?.ageUnknown)}
        onChange={(patch) =>
          props.onUpdateNode(node.id, (n) => ({
            ...n,
            isPlaceholder: false,
            ...(patch.age !== undefined ? { age: patch.age } : {}),
            ...(patch.deceased !== undefined ? { deceased: patch.deceased } : {}),
            interview: { ...n.interview, ...(patch.ageUnknown !== undefined ? { ageUnknown: patch.ageUnknown } : {}) },
          }))
        }
      />
      {props.featuresSlot ?? (
        <FeatureChipsEditor
          node={node}
          familyFeatureChips={familyFeatureChips}
          onUpdateNode={props.onUpdateNode}
          onUpdateCanvas={props.onUpdateCanvas}
        />
      )}
      {props.moreSlot ?? (
        <MoreDetailsSection
          node={node}
          siblings={siblings}
          partners={partners}
          canvas={canvas}
          onUpdateNode={props.onUpdateNode}
          onUpdateCanvas={props.onUpdateCanvas}
          onSelectNode={props.onSelect}
          onMarkAsTwins={props.onMarkAsTwins}
          onUnmarkTwins={props.onUnmarkTwins}
        />
      )}
      <button
        type="button"
        data-testid="button-family-advanced"
        onClick={props.onOpenAdvanced}
        className="min-h-[44px] w-full flex items-center justify-center gap-2 px-3 rounded-md border border-border text-xs font-medium hover:bg-accent transition-colors"
      >
        <SlidersHorizontal className="w-3.5 h-3.5" />
        Advanced properties
      </button>
    </div>
  );
}

export const PersonRow = memo(function PersonRow(props: PersonRowProps) {
  const { node, roleLabel, autoLabel, expanded, rowRef, onSelect } = props;
  const clinicalStatus = getInterviewClinicalStatus(node);
  const isStatusUnknown = clinicalStatus === "unknown";

  return (
    <div
      ref={rowRef}
      data-testid={`person-row-${node.id}`}
      className={`rounded-lg border transition-colors ${
        expanded ? "border-primary bg-primary/5" : "border-border bg-card"
      }`}
    >
      <PersonRowHeader
        node={node}
        roleLabel={roleLabel}
        autoLabel={autoLabel}
        isStatusUnknown={isStatusUnknown}
        onSelect={onSelect}
      />
      {expanded && <PersonRowExpandedBody props={props} isStatusUnknown={isStatusUnknown} />}
    </div>
  );
});
