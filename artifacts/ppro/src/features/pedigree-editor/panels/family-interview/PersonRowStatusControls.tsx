import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";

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

function SexPillsGroup({
  node,
  onUpdateNode,
}: {
  node: PedigreeNode;
  onUpdateNode: (nodeId: string, updater: (node: PedigreeNode) => PedigreeNode) => void;
}) {
  return (
    <div className="grid grid-cols-3 gap-1" role="group" aria-label="Biological sex">
      {SEX_PILLS.map((pill) => (
        <button
          key={pill.value}
          type="button"
          data-testid={`button-family-sex-${pill.value}`}
          aria-pressed={node.type === pill.value}
          onClick={() => onUpdateNode(node.id, (n) => applySexChoice(n, pill.value))}
          className={`min-h-[44px] rounded-md border text-xs font-medium transition-colors ${
            node.type === pill.value
              ? "border-primary bg-primary/10 text-primary font-semibold"
              : "border-border bg-card text-muted-foreground hover:bg-accent"
          }`}
        >
          {pill.label}
        </button>
      ))}
    </div>
  );
}

function ClinicalStatusGroup({
  node,
  isStatusUnknown,
  onUpdateNode,
}: {
  node: PedigreeNode;
  isStatusUnknown: boolean;
  onUpdateNode: (nodeId: string, updater: (node: PedigreeNode) => PedigreeNode) => void;
}) {
  return (
    <div className="grid grid-cols-3 gap-1" role="group" aria-label="Clinical status">
      <button
        type="button"
        data-testid="button-family-status-affected"
        aria-pressed={node.affected}
        onClick={() =>
          onUpdateNode(node.id, (n) => ({
            ...n,
            affected: !n.affected,
            isPlaceholder: false,
            interview: { ...n.interview, statusUnknown: false, statusAsked: true },
          }))
        }
        className={`min-h-[44px] rounded-md border text-xs font-medium transition-colors ${
          node.affected
            ? "border-primary bg-primary text-primary-foreground font-semibold"
            : "border-border bg-card hover:bg-accent"
        }`}
      >
        Affected
      </button>
      <button
        type="button"
        data-testid="button-family-status-deceased"
        aria-pressed={node.deceased}
        onClick={() => onUpdateNode(node.id, (n) => ({ ...n, deceased: !n.deceased, isPlaceholder: false }))}
        className={`min-h-[44px] rounded-md border text-xs font-medium transition-colors ${
          node.deceased
            ? "border-primary bg-primary/10 text-primary font-semibold"
            : "border-border bg-card hover:bg-accent"
        }`}
      >
        † Deceased
      </button>
      <button
        type="button"
        data-testid="button-family-status-unknown"
        aria-pressed={isStatusUnknown}
        onClick={() =>
          onUpdateNode(node.id, (n) => {
            const nextUnknown = !(Boolean(n.interview?.statusUnknown) && !n.affected);
            return {
              ...n,
              affected: false,
              carrier: false,
              isPlaceholder: false,
              interview: { ...n.interview, statusUnknown: nextUnknown, statusAsked: true },
            };
          })
        }
        className={`min-h-[44px] rounded-md border text-xs font-medium transition-colors ${
          isStatusUnknown
            ? "border-amber-500 bg-amber-500/15 text-amber-800 dark:text-amber-200 font-semibold"
            : "border-border bg-card hover:bg-accent"
        }`}
      >
        Unknown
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
        className="min-h-[44px] w-full rounded-md border border-border bg-background px-3 text-xs text-foreground placeholder:text-muted-foreground"
      />
      <ClinicalStatusGroup node={node} isStatusUnknown={isStatusUnknown} onUpdateNode={onUpdateNode} />
    </>
  );
}
