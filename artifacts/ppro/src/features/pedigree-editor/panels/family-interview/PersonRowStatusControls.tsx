import { Square, Circle, Diamond } from "lucide-react";
import { toggleDeceased } from "../../utils/interview-age";
import { PedigreeSymbolGlyph } from "./PedigreeSymbolGlyph";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import {
  applyInterviewClinicalStatus,
  getInterviewClinicalStatus,
} from "@/features/pedigree-editor/interview-studio/interview-status";

const SEX_PILLS: Array<{ value: "male" | "female" | "unknown"; label: string }> = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "unknown", label: "Unknown" },
];

function applySexChoice(n: PedigreeNode, sex: "male" | "female" | "unknown"): PedigreeNode {
  if (sex === "unknown") {
    return { ...n, type: "unknown", isPlaceholder: false, interview: { ...n.interview, sexUnknown: true } };
  }
  if (!n.interview || !("sexUnknown" in n.interview)) {
    return { ...n, type: sex, isPlaceholder: false };
  }
  const { sexUnknown: _removed, ...restInterview } = n.interview;
  return { ...n, type: sex, isPlaceholder: false, interview: restInterview };
}

export function SexPillsGroup({
  node,
  onUpdateNode,
}: {
  node: PedigreeNode;
  onUpdateNode: (nodeId: string, updater: (node: PedigreeNode) => PedigreeNode) => void;
}) {
  const selected = node.type === "unknown" && !node.interview?.sexUnknown ? null : node.type;
  return (
    <div className="grid grid-cols-3 gap-1" role="group" aria-label="Biological sex">
      {SEX_PILLS.map((pill) => (
        <button
          key={pill.value}
          type="button"
          data-testid={`button-family-sex-${pill.value}`}
          aria-pressed={selected === pill.value}
          onClick={() => onUpdateNode(node.id, (n) => applySexChoice(n, pill.value))}
          className={`flex items-center justify-center gap-1.5 min-h-[44px] rounded-full border text-xs font-medium transition-colors active:scale-[0.97] ${
            selected === pill.value
              ? "border-primary bg-primary text-primary-foreground font-semibold"
              : "border-border bg-card text-foreground hover:bg-accent"
          }`}
        >
          {pill.value === "male" ? (
            <Square size={14} />
          ) : pill.value === "female" ? (
            <Circle size={14} />
          ) : (
            <Diamond size={14} />
          )}{" "}
          {pill.label}
        </button>
      ))}
    </div>
  );
}

export function ClinicalStatusGroup({
  node,
  isStatusUnknown,
  onUpdateNode,
}: {
  node: PedigreeNode;
  isStatusUnknown: boolean;
  onUpdateNode: (nodeId: string, updater: (node: PedigreeNode) => PedigreeNode) => void;
}) {
  const clinicalStatus = getInterviewClinicalStatus(node);
  const isUnaffected = clinicalStatus === "unaffected";

  return (
    <div className="grid grid-cols-2 gap-1" role="group" aria-label="Clinical status">
      <button
        type="button"
        data-testid="button-family-status-unaffected"
        aria-pressed={isUnaffected}
        onClick={() => onUpdateNode(node.id, (n) => applyInterviewClinicalStatus(n, "unaffected"))}
        className={`flex items-center justify-center gap-1 min-h-[44px] rounded-full border text-xs font-medium transition-colors active:scale-[0.97] ${
          isUnaffected
            ? "border-foreground bg-foreground text-background font-semibold"
            : "border-border bg-card text-foreground hover:bg-accent"
        }`}
      >
        <PedigreeSymbolGlyph type={node.type} status="unaffected" /> Unaffected
      </button>
      <button
        type="button"
        data-testid="button-family-status-affected"
        aria-pressed={node.affected}
        onClick={() =>
          onUpdateNode(node.id, (n) => applyInterviewClinicalStatus(n, n.affected ? "unaffected" : "affected"))
        }
        className={`flex items-center justify-center gap-1 min-h-[44px] rounded-full border text-xs font-medium transition-colors active:scale-[0.97] ${
          node.affected
            ? "border-foreground bg-foreground text-background font-semibold"
            : "border-border bg-card text-foreground hover:bg-accent"
        }`}
      >
        <PedigreeSymbolGlyph type={node.type} status="affected" /> Affected
      </button>
      <button
        type="button"
        data-testid="button-family-status-unknown"
        aria-pressed={isStatusUnknown}
        onClick={() =>
          onUpdateNode(node.id, (n) => {
            const nextUnknown = !(Boolean(n.interview?.statusUnknown) && !n.affected);
            return applyInterviewClinicalStatus(n, nextUnknown ? "unknown" : "unaffected");
          })
        }
        className={`flex items-center justify-center gap-1 min-h-[44px] rounded-full border text-xs font-medium transition-colors active:scale-[0.97] ${
          isStatusUnknown
            ? "border-amber-600 bg-amber-500/20 text-amber-950 dark:text-amber-100 font-semibold"
            : "border-border bg-card text-foreground hover:bg-accent"
        }`}
      >
        <PedigreeSymbolGlyph type={node.type} status="unknown" /> Unknown
      </button>
      <button
        type="button"
        data-testid="button-family-status-deceased"
        aria-pressed={node.deceased}
        onClick={() => onUpdateNode(node.id, toggleDeceased)}
        className={`flex items-center justify-center gap-1 min-h-[44px] rounded-full border text-xs font-medium transition-colors active:scale-[0.97] ${
          node.deceased
            ? "border-foreground bg-foreground text-background font-semibold"
            : "border-border bg-card text-foreground hover:bg-accent"
        }`}
      >
        <PedigreeSymbolGlyph type={node.type} deceased /> Deceased
      </button>
    </div>
  );
}

export interface PersonRowStatusControlsProps {
  node: PedigreeNode;
  isStatusUnknown: boolean;
  onUpdateNode: (nodeId: string, updater: (node: PedigreeNode) => PedigreeNode) => void;
}

export function PersonRowStatusControls({ node, isStatusUnknown, onUpdateNode }: PersonRowStatusControlsProps) {
  return (
    <>
      <SexPillsGroup node={node} onUpdateNode={onUpdateNode} />
      <input
        type="text"
        aria-label="Person name or label"
        value={node.label}
        placeholder="Name / label (optional)"
        onChange={(e) => onUpdateNode(node.id, (n) => ({ ...n, label: e.target.value, isPlaceholder: false }))}
        className="min-h-[44px] w-full rounded-xl border border-border bg-background px-3 text-xs text-foreground placeholder:text-muted-foreground"
      />
      <ClinicalStatusGroup node={node} isStatusUnknown={isStatusUnknown} onUpdateNode={onUpdateNode} />
    </>
  );
}
