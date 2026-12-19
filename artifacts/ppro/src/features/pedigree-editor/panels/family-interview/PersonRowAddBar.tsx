import { useState } from "react";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";

function ChildPartnerChooser({
  partners,
  onPickPartner,
}: {
  partners: PedigreeNode[];
  onPickPartner: (partnerId?: string) => void;
}) {
  return (
    <div className="p-2 rounded-md border border-border bg-muted/40 space-y-1">
      <div className="text-[11px] text-muted-foreground font-medium">Child with which partner?</div>
      <div className="flex flex-wrap gap-1">
        {partners.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => onPickPartner(p.id)}
            className="min-h-[44px] px-2.5 rounded border border-border bg-card text-xs hover:bg-accent"
          >
            {p.label || p.type}
          </button>
        ))}
        <button
          type="button"
          onClick={() => onPickPartner(undefined)}
          className="min-h-[44px] px-2.5 rounded border border-border bg-card text-xs hover:bg-accent"
        >
          New partner
        </button>
      </div>
    </div>
  );
}

export interface PersonRowAddBarProps {
  nodeId: string;
  partners: PedigreeNode[];
  parentCount: number;
  onAddSibling: (sourceId: string, sex: "female" | "male") => void;
  onAddChild: (sourceId: string, sex?: PedigreeNode["type"], otherPartnerId?: string) => void;
  onAddPartner: (sourceId: string) => void;
  onAddParents: (sourceId: string) => void;
}

export function PersonRowAddBar({
  nodeId,
  partners,
  parentCount,
  onAddSibling,
  onAddChild,
  onAddPartner,
  onAddParents,
}: PersonRowAddBarProps) {
  const [choosingChildPartner, setChoosingChildPartner] = useState(false);

  const handleChildClick = () => {
    if (partners.length > 1) {
      setChoosingChildPartner((v) => !v);
      return;
    }
    onAddChild(nodeId, "unknown", partners[0]?.id);
  };

  const handlePickPartner = (partnerId?: string) => {
    setChoosingChildPartner(false);
    onAddChild(nodeId, "unknown", partnerId);
  };

  return (
    <>
      <div className="flex flex-wrap gap-1">
        <button
          type="button"
          onClick={() => onAddSibling(nodeId, "female")}
          className="min-h-[44px] px-2.5 rounded-md border border-border bg-card text-xs font-medium hover:bg-accent"
        >
          +Sister
        </button>
        <button
          type="button"
          onClick={() => onAddSibling(nodeId, "male")}
          className="min-h-[44px] px-2.5 rounded-md border border-border bg-card text-xs font-medium hover:bg-accent"
        >
          +Brother
        </button>
        <button
          type="button"
          onClick={handleChildClick}
          className="min-h-[44px] px-2.5 rounded-md border border-border bg-card text-xs font-medium hover:bg-accent"
        >
          +Child
        </button>
        <button
          type="button"
          onClick={() => onAddPartner(nodeId)}
          className="min-h-[44px] px-2.5 rounded-md border border-border bg-card text-xs font-medium hover:bg-accent"
        >
          +Partner
        </button>
        <button
          type="button"
          disabled={parentCount >= 2}
          onClick={() => onAddParents(nodeId)}
          className="min-h-[44px] px-2.5 rounded-md border border-border bg-card text-xs font-medium hover:bg-accent disabled:opacity-40 disabled:cursor-not-allowed"
        >
          +Parents
        </button>
      </div>
      {choosingChildPartner && partners.length > 1 && (
        <ChildPartnerChooser partners={partners} onPickPartner={handlePickPartner} />
      )}
    </>
  );
}
