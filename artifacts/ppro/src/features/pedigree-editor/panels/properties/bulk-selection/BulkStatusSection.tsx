import { Dna } from "lucide-react";
import React from "react";
import { commonValue, getStatus } from "./bulk-helpers";
import { PanelSection } from "@/components/shared/panels/PanelSection";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";

type SegmentOption = { key: string; label: string; active: boolean; onClick: () => void };

function SegmentGroup({ options }: { options: SegmentOption[] }) {
  return (
    <div className="flex bg-muted/60 p-0.5 rounded-lg border border-border/60 items-stretch w-full">
      {options.map((opt, idx) => (
        <React.Fragment key={opt.key}>
          {idx > 0 && <div className="w-[1px] h-3.5 bg-border/50 shrink-0 self-center" />}
          <button
            type="button"
            onClick={opt.onClick}
            className={`flex-1 py-1 rounded-md text-[10px] font-medium transition-all border text-center ${
              opt.active
                ? "bg-card text-primary border-border/75 shadow-xs font-semibold"
                : "border-transparent text-muted-foreground hover:text-foreground hover:bg-card/25"
            }`}
          >
            {opt.label}
          </button>
        </React.Fragment>
      ))}
    </div>
  );
}

/** Affected / carrier / unaffected, applied to every selected node. Shows the status they all share. */
function StatusGroup({
  selectedIds,
  selectedNodes,
  onUpdateSelectedNode,
  onBulkUpdate,
}: {
  selectedIds: Set<string>;
  selectedNodes: PedigreeNode[];
  onUpdateSelectedNode: (updates: Partial<PedigreeNode>) => void;
  onBulkUpdate: (updates: Partial<PedigreeNode> | ((node: PedigreeNode) => Partial<PedigreeNode>)) => void;
}) {
  const applyStatus = (status: string) => {
    const upd: Partial<PedigreeNode> = {
      affected: status === "affected",
      carrier: status === "carrier",
    };
    if (status !== "affected") {
      upd.shading = undefined;
    }
    if (selectedIds.size === 1) onUpdateSelectedNode(upd);
    else onBulkUpdate(upd);
  };

  const commonStatus = commonValue(selectedNodes.map(getStatus));
  const statusOptions: SegmentOption[] = [
    { key: "unaffected", label: "Unaffected", active: commonStatus === "unaffected", onClick: () => applyStatus("unaffected") },
    { key: "affected", label: "Affected", active: commonStatus === "affected", onClick: () => applyStatus("affected") },
    { key: "carrier", label: "Carrier", active: commonStatus === "carrier", onClick: () => applyStatus("carrier") },
  ];

  return (
    <div>
      <label className="text-[10px] text-muted-foreground uppercase tracking-wider block mb-1">Status (all)</label>
      <SegmentGroup options={statusOptions} />
    </div>
  );
}

/** Deceased / stillbirth / proband / pinned, toggled on every selected node. */
function FlagGroup({
  selectedNodes,
  onBulkUpdate,
}: {
  selectedNodes: PedigreeNode[];
  onBulkUpdate: (updates: Partial<PedigreeNode> | ((node: PedigreeNode) => Partial<PedigreeNode>)) => void;
}) {
  const allOf = (pick: (n: PedigreeNode) => boolean | undefined) => selectedNodes.length > 0 && selectedNodes.every(pick);
  const flagDefs = [
    { key: "deceased", label: "Deceased", active: allOf(n => n.deceased) },
    { key: "stillbirth", label: "Stillbirth", active: allOf(n => n.stillbirth) },
    { key: "proband", label: "Proband", active: allOf(n => n.proband) },
    { key: "pinned", label: "Pinned", active: allOf(n => n.pinned) },
  ] as const;
  const flagOptions: SegmentOption[] = flagDefs.map((opt) => ({
    key: opt.key,
    label: opt.label,
    active: opt.active,
    onClick: () => {
      const nextVal = !opt.active;
      const updates: any = { [opt.key]: nextVal };
      if (opt.key === "stillbirth" && nextVal) {
        updates.deceased = true;
      }
      onBulkUpdate(updates);
    },
  }));

  return (
    <div>
      <label className="text-[10px] text-muted-foreground uppercase tracking-wider block mb-1">Flags (all)</label>
      <SegmentGroup options={flagOptions} />
    </div>
  );
}

/** Sets affected/carrier status on every selected node (or on the one node when only one is selected). */
export function BulkStatusSection({
  selectedIds,
  selectedNodes,
  onUpdateSelectedNode,
  onBulkUpdate,
}: {
  selectedIds: Set<string>;
  selectedNodes: PedigreeNode[];
  onUpdateSelectedNode: (updates: Partial<PedigreeNode>) => void;
  onBulkUpdate: (updates: Partial<PedigreeNode> | ((node: PedigreeNode) => Partial<PedigreeNode>)) => void;
}) {
  return (
    <PanelSection title="Bulk Status" icon={<Dna className="w-3 h-3" />}>
      <div className="space-y-3">
        <StatusGroup
          selectedIds={selectedIds}
          selectedNodes={selectedNodes}
          onUpdateSelectedNode={onUpdateSelectedNode}
          onBulkUpdate={onBulkUpdate}
        />
        <FlagGroup selectedNodes={selectedNodes} onBulkUpdate={onBulkUpdate} />
      </div>
    </PanelSection>
  );
}
