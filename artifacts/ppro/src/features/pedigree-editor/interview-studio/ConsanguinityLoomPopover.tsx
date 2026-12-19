import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { MoveHandle } from "./MoveHandle";
import { computeConsanguinityPreview, type ConsanguinityPreviewResult } from "./interview-batch-mutations";
import type { CanvasData, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import {
  LoopDiagramIcon,
  PopoverStepBody,
} from "@/features/pedigree-editor/panels/family-interview/RelationshipPromptSteps";
import { useRelationshipModal } from "@/features/pedigree-editor/panels/family-interview/use-relationship-modal";
import type { CoupleRelationshipKind } from "@/features/pedigree-editor/utils/consanguinity-builder";

const LOOM_CHOICES: Array<{ kind: CoupleRelationshipKind; label: string; detail: string; fBadge: string }> = [
  { kind: "first_cousins", detail: "One shared pair of grandparents", label: "First cousins", fBadge: "F = 1/16" },
  {
    kind: "double_first_cousins",
    detail: "Two shared pairs of grandparents",
    label: "Double first cousins",
    fBadge: "F = 1/8",
  },
  {
    kind: "uncle_niece",
    detail: "One is a sibling of the other’s parent",
    label: "Uncle–niece / Aunt–nephew",
    fBadge: "F = 1/8",
  },
  { kind: "second_cousins", detail: "Shared great-grandparents", label: "Second cousins", fBadge: "F = 1/64" },
  { kind: "not_sure", detail: "Mark related without adding ancestors", label: "Not sure", fBadge: "Double bar" },
];

export interface ConsanguinityLoomPopoverProps {
  open: boolean;
  canvas: CanvasData;
  node: PedigreeNode | null;
  partner: PedigreeNode | null;
  onClose: () => void;
  onUpdateCanvas: (updater: (prev: CanvasData) => CanvasData) => void;
  onPreviewChange: (preview: ConsanguinityPreviewResult | null) => void;
  onCommitted: (summaryLabel: string) => void;
}

interface LoomContentProps {
  canvas: CanvasData;
  node: PedigreeNode;
  partner: PedigreeNode;
  onClose: () => void;
  onUpdateCanvas: (updater: (prev: CanvasData) => CanvasData) => void;
  onPreviewChange: (preview: ConsanguinityPreviewResult | null) => void;
  onCommitted: (summaryLabel: string) => void;
}

function LoomContent({
  canvas,
  node,
  partner,
  onClose,
  onUpdateCanvas,
  onPreviewChange,
  onCommitted,
}: LoomContentProps) {
  const [hoveredKind, setHoveredKind] = useState<CoupleRelationshipKind | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const lastChoiceKindRef = useRef<CoupleRelationshipKind | null>(null);
  const openerRef = useRef<HTMLElement | SVGElement | null>(null);

  const flow = useRelationshipModal(canvas, node.id, partner.id, (updater) => {
    onUpdateCanvas(updater);
    onCommitted(lastChoiceKindRef.current === "not_sure" ? "Marked couple as related" : "Consanguinity loop woven");
    onClose();
  });

  useEffect(() => {
    openerRef.current = document.activeElement as HTMLElement | SVGElement | null;
    dialogRef.current?.focus();
    return () => {
      const opener = openerRef.current;
      if (opener && opener.isConnected && typeof opener.focus === "function") {
        opener.focus();
      }
    };
  }, []);

  const { handleOpenChange } = flow;
  useEffect(() => {
    handleOpenChange(true);
    return () => handleOpenChange(false);
  }, [handleOpenChange]);

  useEffect(() => {
    if (!hoveredKind) {
      onPreviewChange(null);
      return;
    }
    const preview = computeConsanguinityPreview(canvas, node.id, partner.id, hoveredKind);
    onPreviewChange(preview.ok ? preview : null);
  }, [hoveredKind, canvas, node.id, partner.id, onPreviewChange]);

  useEffect(() => {
    return () => onPreviewChange(null);
  }, [onPreviewChange]);

  const isPartnerSide = flow.sideTargetId === partner.id;
  const sideTargetLabel = (isPartnerSide ? partner : node).label;
  const sideTargetFallback = isPartnerSide ? "the partner" : "this person";
  const leftName =
    node.label?.trim() || (node.type === "male" ? "Father" : node.type === "female" ? "Mother" : "Partner A");
  const rightName =
    partner.label?.trim() || (partner.type === "male" ? "Father" : partner.type === "female" ? "Mother" : "Partner B");

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      data-family-panel="true"
      data-testid="consanguinity-loom-popover"
      role="dialog"
      aria-label="How are partners related?"
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Escape") onClose();
      }}
      className="absolute left-4 top-16 z-40 w-[min(410px,calc(100%-32px))] max-h-[calc(100%-76px)] overflow-y-auto rounded-2xl bg-popover px-4 pb-4 shadow-2xl ring-1 ring-border outline-none"
      style={{ touchAction: "auto" }}
    >
      <MoveHandle label="relationship window" />
      <div className="flex items-start justify-between gap-2 pb-3">
        <div className="min-w-0">
          <div className="text-base font-semibold leading-snug tracking-tight text-foreground">
            How are {leftName} &amp; {rightName} related?
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            Hover or focus a diagram to preview the shared ancestry.
          </div>
        </div>
        <button
          type="button"
          aria-label="Close relationship loom"
          onClick={onClose}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {flow.errorReason && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {flow.errorReason}
        </div>
      )}

      {!flow.pendingKind ? (
        <div className="divide-y divide-border border-y border-border">
          {LOOM_CHOICES.map((choice) => (
            <button
              key={choice.kind}
              type="button"
              aria-label={choice.label}
              aria-describedby={`loom-desc-${choice.kind}`}
              onMouseEnter={() => setHoveredKind(choice.kind)}
              onMouseLeave={() => setHoveredKind(null)}
              onFocus={() => setHoveredKind(choice.kind)}
              onBlur={() => setHoveredKind(null)}
              onClick={() => {
                lastChoiceKindRef.current = choice.kind;
                flow.handleChoice(choice.kind);
              }}
              className="w-full px-2 py-2 group flex items-center justify-between gap-2 text-left hover:bg-accent focus-visible:bg-accent transition-colors"
            >
              <span className="flex items-center gap-4 text-sm font-semibold">
                <LoopDiagramIcon kind={choice.kind} />
                <span>
                  {choice.label}
                  <span
                    id={`loom-desc-${choice.kind}`}
                    className="block mt-0.5 text-xs font-normal text-muted-foreground"
                  >
                    {choice.detail} ({choice.fBadge})
                  </span>
                </span>
              </span>
              <span aria-hidden="true" className="whitespace-nowrap text-xs font-mono text-primary tabular-nums">
                {choice.fBadge}
              </span>
            </button>
          ))}
        </div>
      ) : (
        <PopoverStepBody
          pendingKind={flow.pendingKind}
          olderPartnerId={flow.olderPartnerId}
          sideTargetLabel={sideTargetLabel}
          sideTargetFallback={sideTargetFallback}
          node={node}
          partner={partner}
          onPickChoice={flow.handleChoice}
          onPickOlder={flow.handleOlderSelected}
          onPickSide={(side) =>
            flow.commit(flow.pendingKind!, {
              ...(flow.olderPartnerId ? { olderPartnerId: flow.olderPartnerId } : {}),
              side,
            })
          }
        />
      )}
    </div>
  );
}

/**
 * Floating Studio popover for weaving consanguineous loops directly over the pedigree canvas.
 * Hovering or focusing a preset projects translucent ghost ancestors onto the SVG canvas before commit.
 */
export function ConsanguinityLoomPopover(props: ConsanguinityLoomPopoverProps) {
  if (!props.open || !props.node || !props.partner) return null;
  return (
    <LoomContent
      canvas={props.canvas}
      node={props.node}
      partner={props.partner}
      onClose={props.onClose}
      onUpdateCanvas={props.onUpdateCanvas}
      onPreviewChange={props.onPreviewChange}
      onCommitted={props.onCommitted}
    />
  );
}
