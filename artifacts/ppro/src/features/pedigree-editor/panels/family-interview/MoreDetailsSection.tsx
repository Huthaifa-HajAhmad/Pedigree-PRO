import { ChevronDown, ChevronRight } from "lucide-react";
import { useState, type ReactNode } from "react";
import { RelationshipModalPopover } from "./RelationshipModalPopover";
import { SamePersonPicker } from "./SamePersonPicker";
import type { CanvasData, PedigreeNode } from "@/features/pedigree-editor/canvas/types";

export interface MoreDetailsSectionProps {
  node: PedigreeNode;
  siblings: PedigreeNode[];
  partners?: PedigreeNode[];
  canvas?: CanvasData;
  onUpdateNode: (nodeId: string, updater: (node: PedigreeNode) => PedigreeNode) => void;
  onUpdateCanvas?: (updater: (prev: CanvasData) => CanvasData) => void;
  onSelectNode?: (nodeId: string) => void;
  onMarkAsTwins?: (nodeIds: string[], twinType: "m" | "d") => void;
  onUnmarkTwins?: (nodeIds: string[]) => void;
  extraSlot?: ReactNode;
}

export function MoreDetailsSection({
  node,
  siblings,
  partners = [],
  canvas,
  onUpdateNode,
  onUpdateCanvas,
  onSelectNode,
  onMarkAsTwins,
  onUnmarkTwins,
  extraSlot,
}: MoreDetailsSectionProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="rounded-md border border-border/70 bg-muted/20">
      <button
        type="button"
        data-testid="button-more-details"
        aria-expanded={expanded}
        onClick={() => setExpanded((v) => !v)}
        className="min-h-[44px] w-full px-3 flex items-center justify-between text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        <span>More details</span>
        {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
      </button>

      {expanded && (
        <div className="px-3 pb-3 pt-1 space-y-2.5 border-t border-border/60">
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              aria-pressed={node.carrier}
              onClick={() =>
                onUpdateNode(node.id, (n) => ({
                  ...n,
                  carrier: !n.carrier,
                  isPlaceholder: false,
                }))
              }
              className={`min-h-[44px] rounded-md border text-xs font-medium ${
                node.carrier ? "border-primary bg-primary/10 text-primary font-semibold" : "border-border bg-card"
              }`}
            >
              Carrier
            </button>
            <button
              type="button"
              aria-pressed={Boolean(node.adopted)}
              onClick={() => onUpdateNode(node.id, (n) => ({ ...n, adopted: !n.adopted, isPlaceholder: false }))}
              className={`min-h-[44px] rounded-md border text-xs font-medium ${
                node.adopted ? "border-primary bg-primary/10 text-primary font-semibold" : "border-border bg-card"
              }`}
            >
              Adopted
            </button>
            <button
              type="button"
              aria-pressed={node.type === "pregnancy"}
              onClick={() =>
                onUpdateNode(node.id, (n) => ({
                  ...n,
                  type: n.type === "pregnancy" ? "unknown" : "pregnancy",
                  isPlaceholder: false,
                }))
              }
              className={`min-h-[44px] rounded-md border text-xs font-medium ${
                node.type === "pregnancy"
                  ? "border-primary bg-primary/10 text-primary font-semibold"
                  : "border-border bg-card"
              }`}
            >
              Pregnancy
            </button>
            <button
              type="button"
              aria-pressed={node.type === "sab"}
              onClick={() =>
                onUpdateNode(node.id, (n) => ({
                  ...n,
                  type: n.type === "sab" ? "unknown" : "sab",
                  isPlaceholder: false,
                }))
              }
              className={`min-h-[44px] rounded-md border text-xs font-medium ${
                node.type === "sab"
                  ? "border-primary bg-primary/10 text-primary font-semibold"
                  : "border-border bg-card"
              }`}
            >
              SAB / Loss
            </button>
            <button
              type="button"
              aria-pressed={Boolean(node.stillbirth)}
              onClick={() =>
                onUpdateNode(node.id, (n) => {
                  const next = !n.stillbirth;
                  return {
                    ...n,
                    stillbirth: next,
                    deceased: next ? true : n.deceased,
                    isPlaceholder: false,
                  };
                })
              }
              className={`min-h-[44px] col-span-2 rounded-md border text-xs font-medium ${
                node.stillbirth ? "border-primary bg-primary/10 text-primary font-semibold" : "border-border bg-card"
              }`}
            >
              Stillbirth
            </button>
          </div>

          {siblings.length > 0 && onMarkAsTwins && (
            <div className="space-y-1">
              <div className="text-[11px] font-medium text-muted-foreground">Twin pairing</div>
              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  onClick={() => onMarkAsTwins([node.id, siblings[0]!.id], "m")}
                  className="min-h-[44px] px-2.5 rounded-md border border-border bg-card text-xs hover:bg-accent"
                >
                  MZ twin ({siblings[0]!.label || "Sibling"})
                </button>
                <button
                  type="button"
                  onClick={() => onMarkAsTwins([node.id, siblings[0]!.id], "d")}
                  className="min-h-[44px] px-2.5 rounded-md border border-border bg-card text-xs hover:bg-accent"
                >
                  DZ twin ({siblings[0]!.label || "Sibling"})
                </button>
                {onUnmarkTwins && (
                  <button
                    type="button"
                    onClick={() => onUnmarkTwins([node.id])}
                    className="min-h-[44px] px-2.5 rounded-md border border-border bg-card text-xs hover:bg-accent"
                  >
                    Unmark twin
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-1.5">
            <input
              type="text"
              aria-label="Primary genotype"
              placeholder="Genotype 1 (e.g. +/+)"
              value={node.genotype ?? ""}
              onChange={(e) =>
                onUpdateNode(node.id, (n) => ({
                  ...n,
                  genotype: e.target.value || undefined,
                  isPlaceholder: false,
                }))
              }
              className="min-h-[44px] rounded-md border border-border bg-background px-2.5 text-xs"
            />
            <input
              type="text"
              aria-label="Secondary genotype"
              placeholder="Genotype 2"
              value={node.genotype2 ?? ""}
              onChange={(e) =>
                onUpdateNode(node.id, (n) => ({
                  ...n,
                  genotype2: e.target.value || undefined,
                  isPlaceholder: false,
                }))
              }
              className="min-h-[44px] rounded-md border border-border bg-background px-2.5 text-xs"
            />
          </div>

          <textarea
            aria-label="Clinical notes"
            rows={2}
            placeholder="Clinical notes..."
            value={node.notes ?? ""}
            onChange={(e) =>
              onUpdateNode(node.id, (n) => ({
                ...n,
                notes: e.target.value || undefined,
                isPlaceholder: false,
              }))
            }
            className="w-full rounded-md border border-border bg-background p-2.5 text-xs resize-y"
          />

          {canvas && onUpdateCanvas && (
            <div className="space-y-1">
              {(partners.length > 0 || !node.isPlaceholder) && (
                <div className="text-[11px] font-medium text-muted-foreground">Consanguinity &amp; Deduplication</div>
              )}
              {partners.map((partner) => (
                <RelationshipModalPopover
                  key={partner.id}
                  canvas={canvas}
                  node={node}
                  partner={partner}
                  onUpdateCanvas={onUpdateCanvas}
                />
              ))}
              <SamePersonPicker
                canvas={canvas}
                node={node}
                onUpdateCanvas={onUpdateCanvas}
                onSelectNode={onSelectNode}
              />
            </div>
          )}

          {extraSlot}
        </div>
      )}
    </div>
  );
}
