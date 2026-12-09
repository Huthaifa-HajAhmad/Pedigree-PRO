import { User } from "lucide-react";
import { calculateAgeFromDob } from "../types";
import { PanelSection } from "@/components/shared/panels/PanelSection";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";

const TEXT_INPUT_CLASS = "w-36 bg-background border border-border/80 rounded-lg px-2.5 py-1 text-xs outline-none hover:bg-accent/20 focus:border-muted-foreground/45 focus-visible:ring-0 shadow-none transition-all duration-200";

/** Inside text, age and date of birth. Entering a date of birth also fills in the age. */
export function BasicInfoSection({
  node,
  onUpdateSelectedNode,
}: {
  node: PedigreeNode;
  onUpdateSelectedNode: (updates: Partial<PedigreeNode>) => void;
}) {
  return (
    <PanelSection title="Basic Info" icon={<User className="w-3 h-3" />}>
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="prop-node-inside-text" className="text-xs text-muted-foreground uppercase tracking-wider">Inside Text</label>
          <input id="prop-node-inside-text" data-testid="input-node-inside-text" value={node.insideText ?? ""}
            onChange={(e) => onUpdateSelectedNode({ insideText: e.target.value || undefined })}
            placeholder="e.g. 3" className={TEXT_INPUT_CLASS} />
        </div>
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="prop-node-age" className="text-xs text-muted-foreground uppercase tracking-wider">Age</label>
          <input id="prop-node-age" data-testid="input-node-age" value={node.age ?? ""}
            onChange={(e) => onUpdateSelectedNode({ age: e.target.value || undefined })}
            placeholder="e.g. 42 or 3m" className={TEXT_INPUT_CLASS} />
        </div>
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="prop-node-dob" className="text-xs text-muted-foreground uppercase tracking-wider">Date of Birth</label>
          <input id="prop-node-dob" type="date" value={node.dob ?? ""}
            onChange={(e) => {
              const dobVal = e.target.value;
              const calculatedAge = calculateAgeFromDob(dobVal);
              onUpdateSelectedNode({
                dob: dobVal || undefined,
                age: calculatedAge || node.age
              });
            }}
            className="w-36 bg-background border border-border/80 rounded-lg px-2.5 py-1 text-xs outline-none hover:bg-accent/20 focus:border-muted-foreground/45 focus-visible:ring-0 shadow-none text-muted-foreground transition-all duration-200" />
        </div>
      </div>
    </PanelSection>
  );
}
