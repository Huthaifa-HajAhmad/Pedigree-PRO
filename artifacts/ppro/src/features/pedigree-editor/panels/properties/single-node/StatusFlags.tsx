import React from "react";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";

type UpdateNode = (updates: Partial<PedigreeNode>) => void;

/** Affected, unaffected or carrier, plus the deceased, stillbirth, proband and pinned toggles. */
export function StatusFlags({ node, onUpdateSelectedNode }: { node: PedigreeNode; onUpdateSelectedNode: UpdateNode }) {
  return (
    <div>
      <label className="text-xs text-muted-foreground uppercase tracking-wider block mb-1.5">Status & Flags</label>
      <div className="space-y-1.5">
        <StatusButtons node={node} onUpdateSelectedNode={onUpdateSelectedNode} />
        <FlagButtons node={node} onUpdateSelectedNode={onUpdateSelectedNode} />
      </div>
    </div>
  );
}

function StatusButtons({ node, onUpdateSelectedNode }: { node: PedigreeNode; onUpdateSelectedNode: UpdateNode }) {
  const getStatus = (n: PedigreeNode) => n.affected ? "affected" : n.carrier ? "carrier" : "unaffected";
  const applyStatus = (status: string) => {
    const upd: Partial<PedigreeNode> = {
      affected: status === "affected",
      carrier: status === "carrier",
      phenotypeStatus: status === "affected" ? "affected" : "unaffected",
    };
    if (status !== "affected") {
      upd.shading = undefined;
    }
    onUpdateSelectedNode(upd);
  };

  return (
    <div className="flex bg-muted/60 p-0.5 rounded-lg border border-border/60 items-stretch w-full">
      {([
        { value: "unaffected", label: "Unaffected" },
        { value: "affected", label: "Affected" },
        { value: "carrier", label: "Carrier" }
      ] as const).map((opt, idx) => {
        const isActive = getStatus(node) === opt.value;
        return (
          <React.Fragment key={opt.value}>
            {idx > 0 && <div className="w-[1px] h-3.5 bg-border/50 shrink-0 self-center" />}
            <button
              type="button"
              key={opt.value}
              data-testid={`button-status-${opt.value}`}
              onClick={() => applyStatus(opt.value)}
              className={`flex-1 py-1 rounded-md text-[10px] font-medium transition-all border text-center ${
                isActive
                  ? "bg-card text-primary border-border/75 shadow-xs font-semibold"
                  : "border-transparent text-muted-foreground hover:text-foreground hover:bg-card/25"
              }`}
            >
              {opt.label}
            </button>
          </React.Fragment>
        );
      })}
    </div>
  );
}

function FlagButtons({ node, onUpdateSelectedNode }: { node: PedigreeNode; onUpdateSelectedNode: UpdateNode }) {
  return (
    <div className="flex bg-muted/60 p-0.5 rounded-lg border border-border/60 items-stretch w-full">
      {([
        { key: "deceased", label: "Deceased", disabled: false },
        { key: "stillbirth", label: "Stillbirth", disabled: node.type === "pregnancy" || node.type === "sab" },
        { key: "proband", label: "Proband", disabled: false },
        { key: "pinned", label: "Pinned", disabled: false }
      ] as const).map((opt, idx) => {
        const isActive = !!node[opt.key];
        const disabled = opt.disabled;
        return (
          <React.Fragment key={opt.key}>
            {idx > 0 && <div className="w-[1px] h-3.5 bg-border/50 shrink-0 self-center" />}
            <button
              type="button"
              key={opt.key}
              data-testid={`toggle-${opt.key}`}
              onClick={() => {
                if (disabled) return;
                const nextVal = !node[opt.key];
                const updates: any = { [opt.key]: nextVal };
                if (opt.key === "stillbirth" && nextVal) {
                  updates.deceased = true;
                }
                onUpdateSelectedNode(updates);
              }}
              className={`flex-1 py-1 rounded-md text-[10px] font-medium transition-all border text-center ${
                disabled
                  ? "opacity-40 cursor-not-allowed border-transparent text-muted-foreground"
                  : isActive
                  ? "bg-card text-primary border-border/75 shadow-xs font-semibold"
                  : "border-transparent text-muted-foreground hover:text-foreground hover:bg-card/25"
              }`}
            >
              {opt.label}
            </button>
          </React.Fragment>
        );
      })}
    </div>
  );
}
