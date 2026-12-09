import { useRef } from "react";
import { useCanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";
import { useToolbarLayout } from "@/features/pedigree-editor/toolbar/hooks/useToolbarLayout";
import { useRibbonFades } from "@/features/pedigree-editor/toolbar/use-ribbon-fades";
import { useRibbonConfirm, RibbonConfirmDialog } from "@/features/pedigree-editor/toolbar/RibbonConfirm";
import { RibbonBackLink, RibbonEditGroups } from "@/features/pedigree-editor/toolbar/RibbonEditGroups";
import { RibbonPanelGroups } from "@/features/pedigree-editor/toolbar/RibbonPanelGroups";
import type { RibbonToolbarProps } from "@/features/pedigree-editor/toolbar/ribbon-types";

export function RibbonToolbar(props: RibbonToolbarProps) {
  const { mode } = useToolbarLayout();
  const scrollRef = useRef<HTMLDivElement>(null);
  const { showLeftFade, showRightFade } = useRibbonFades(scrollRef);
  const { config } = useCanvasConfig();
  const height = config.toolbarHeight ?? 96;
  const { confirmOpen, setConfirmOpen, confirmProps, openConfirm } = useRibbonConfirm();

  const hideLabels = mode === "minimal" || mode === "overflow";
  const compactSecondaries = mode === "compact";
  const groupContext = { props, openConfirm, hideLabels, hideSecondaryLabels: hideLabels || compactSecondaries };

  return (
    <div className="relative flex-shrink-0" data-print-hidden>
      {/* Left fade */}
      <div className={`ribbon-fade-left ${showLeftFade ? "visible" : ""}`} />
      {/* Right fade */}
      <div className={`ribbon-fade-right ${showRightFade ? "visible" : ""}`} />

      <div
        ref={scrollRef}
        role="toolbar"
        aria-orientation="horizontal"
        aria-label="Pedigree editor toolbar"
        className="ribbon-scroll flex items-center flex-nowrap border-b border-border bg-card overflow-x-auto"
        style={{ height: `${height}px` }}
        onClick={(e) => {
          const btn = (e.target as HTMLElement).closest("button, [role='button']");
          if (btn && btn.closest("[data-node-group='true']")) {
            props.clearSelection?.();
          }
        }}
      >
        <RibbonBackLink />
        <RibbonEditGroups {...groupContext} />
        <RibbonPanelGroups {...groupContext} />
      </div>

      {/* Hidden live region for save status announcements */}
      <span className="sr-only" aria-live="polite">
        {props.saveStatus === "saving" ? "Saving pedigree" : props.saveStatus === "saved" ? "Pedigree saved" : ""}
      </span>

      <RibbonConfirmDialog confirmOpen={confirmOpen} confirmProps={confirmProps} setConfirmOpen={setConfirmOpen} />
    </div>
  );
}
