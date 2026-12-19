import { Calendar, Dna, GitBranch, Hash, Link2, RotateCcw, Rows3, Shapes, X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { QuickColorPicker, QuickSegmented, QuickSlider, QuickToggle } from "./quick-settings/QuickSettingsControls";
import type { QuickSettingsKind, QuickSettingsTarget } from "./quick-settings/types";
import type { PedigreeEdge } from "@/features/pedigree-editor/canvas/types";
import {
  DEFAULT_CANVAS_CONFIG,
  useCanvasConfig,
  type CanvasConfig,
} from "@/features/pedigree-editor/context/CanvasConfigContext";

interface MetaEntry {
  title: string;
  scope: string;
  icon: React.ReactNode;
}

const KIND_META: Record<QuickSettingsKind, MetaEntry> = {
  genotype: { title: "Genotype style", scope: "Canvas", icon: <Dna className="w-3.5 h-3.5" /> },
  label: { title: "Label style", scope: "Canvas", icon: <Hash className="w-3.5 h-3.5" /> },
  age: { title: "Age & DOB style", scope: "Canvas", icon: <Calendar className="w-3.5 h-3.5" /> },
  node: { title: "Symbol style", scope: "Canvas", icon: <Shapes className="w-3.5 h-3.5" /> },
  edge: { title: "Relationship line", scope: "Line & Canvas", icon: <Link2 className="w-3.5 h-3.5" /> },
  sibship: { title: "Sibship & drop lines", scope: "Canvas", icon: <GitBranch className="w-3.5 h-3.5" /> },
  rail: { title: "Generation rail", scope: "Canvas", icon: <Rows3 className="w-3.5 h-3.5" /> },
};

const EDGE_TYPE_OPTIONS: Array<{ value: "couple" | "consanguinity" | "divorced" | "separated"; label: string }> = [
  { value: "couple", label: "Couple" },
  { value: "consanguinity", label: "Consanguinity" },
  { value: "divorced", label: "Divorced" },
  { value: "separated", label: "Separated" },
];

export interface CanvasQuickSettingsPopoverProps {
  target: QuickSettingsTarget;
  edges: PedigreeEdge[];
  showAutoLabels: boolean;
  showGenerationRail: boolean;
  generationRailMode: "global" | "per-family";
  liveLayout: boolean;
  onSetShowAutoLabels: (show: boolean) => void;
  onSetShowGenerationRail: (show: boolean) => void;
  onSetGenerationRailMode: (mode: "global" | "per-family") => void;
  onUpdateEdgeType: (edgeId: string, newType: PedigreeEdge["type"]) => void;
  onRunAutoLayout: () => void;
  onClose: () => void;
}

function clampPopoverPosition(anchorX: number, anchorY: number, pw: number, ph: number) {
  const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
  const vh = typeof window !== "undefined" ? window.innerHeight : 800;
  let x = anchorX + 16;
  if (x + pw > vw - 12) {
    x = Math.max(12, anchorX - pw - 16);
  }
  const y = Math.max(12, Math.min(anchorY - ph / 2, vh - ph - 12));
  return { x, y };
}

export function CanvasQuickSettingsPopover({
  target,
  edges,
  showAutoLabels,
  showGenerationRail,
  generationRailMode,
  liveLayout,
  onSetShowAutoLabels,
  onSetShowGenerationRail,
  onSetGenerationRailMode,
  onUpdateEdgeType,
  onRunAutoLayout,
  onClose,
}: CanvasQuickSettingsPopoverProps) {
  const { config, updateConfig } = useCanvasConfig();
  const popoverRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number }>(() =>
    clampPopoverPosition(target.clientX, target.clientY, 280, 260),
  );
  const lockedAnchorRef = useRef<{ x: number; y: number } | null>(null);

  // Measure and lock the initial screen anchor once when a target opens;
  // re-clamp only on window resize or popover self-height changes, never chasing SVG zoom/pan/reflow.
  useLayoutEffect(() => {
    const pw = popoverRef.current?.offsetWidth || 280;
    const ph = popoverRef.current?.offsetHeight || 260;
    let anchorX = target.clientX;
    let anchorY = target.clientY;
    if (target.anchorElementId) {
      const el = document.getElementById(target.anchorElementId);
      if (el) {
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 || rect.height > 0) {
          anchorX = rect.right;
          anchorY = rect.top + rect.height / 2;
        }
      }
    }
    lockedAnchorRef.current = { x: anchorX, y: anchorY };
    setPos(clampPopoverPosition(anchorX, anchorY, pw, ph));

    const reclamp = () => {
      const anchor = lockedAnchorRef.current;
      if (!anchor) return;
      const curW = popoverRef.current?.offsetWidth || 280;
      const curH = popoverRef.current?.offsetHeight || 260;
      setPos(clampPopoverPosition(anchor.x, anchor.y, curW, curH));
    };

    window.addEventListener("resize", reclamp);
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined" && popoverRef.current) {
      observer = new ResizeObserver(reclamp);
      observer.observe(popoverRef.current);
    }
    return () => {
      window.removeEventListener("resize", reclamp);
      observer?.disconnect();
    };
  }, [target]);

  // Focus the dialog on open (engaging use-pedigree-keyboard's dialog guard) and restore focus on close.
  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    popoverRef.current?.focus({ preventScroll: true });
    return () => {
      if (previouslyFocused && typeof previouslyFocused.focus === "function" && document.contains(previouslyFocused)) {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown, true);
    };
  }, [onClose]);

  const applyGeometryConfig = (patch: Partial<CanvasConfig>) => {
    updateConfig(patch);
    if (liveLayout) {
      onRunAutoLayout();
    }
  };

  const handleResetSection = () => {
    switch (target.kind) {
      case "genotype":
        applyGeometryConfig({
          showGenotypes: DEFAULT_CANVAS_CONFIG.showGenotypes,
          genotypeFontSize: DEFAULT_CANVAS_CONFIG.genotypeFontSize,
          genotypeOffset: DEFAULT_CANVAS_CONFIG.genotypeOffset,
          genotypeMutantColor: DEFAULT_CANVAS_CONFIG.genotypeMutantColor,
          genotypeWildtypeColor: DEFAULT_CANVAS_CONFIG.genotypeWildtypeColor,
          genotypeSeparatorColor: DEFAULT_CANVAS_CONFIG.genotypeSeparatorColor,
        });
        break;
      case "label":
        onSetShowAutoLabels(true);
        updateConfig({
          autoLabelFontSize: DEFAULT_CANVAS_CONFIG.autoLabelFontSize,
          autoLabelColor: DEFAULT_CANVAS_CONFIG.autoLabelColor,
          showRelationshipLabels: DEFAULT_CANVAS_CONFIG.showRelationshipLabels,
        });
        break;
      case "age":
        updateConfig({
          showAge: DEFAULT_CANVAS_CONFIG.showAge,
          ageFontSize: DEFAULT_CANVAS_CONFIG.ageFontSize,
        });
        break;
      case "node":
        applyGeometryConfig({
          nodeSize: DEFAULT_CANVAS_CONFIG.nodeSize,
          carrierDotRadius: DEFAULT_CANVAS_CONFIG.carrierDotRadius,
          nodeStrokeColor: DEFAULT_CANVAS_CONFIG.nodeStrokeColor,
        });
        break;
      case "edge":
        updateConfig({
          edgeWidthNormal: DEFAULT_CANVAS_CONFIG.edgeWidthNormal,
          edgeColor: DEFAULT_CANVAS_CONFIG.edgeColor,
          showEdgeBridges: DEFAULT_CANVAS_CONFIG.showEdgeBridges,
          edgeArcRadius: DEFAULT_CANVAS_CONFIG.edgeArcRadius,
        });
        break;
      case "sibship":
        updateConfig({
          edgeWidthNormal: DEFAULT_CANVAS_CONFIG.edgeWidthNormal,
          edgeColor: DEFAULT_CANVAS_CONFIG.edgeColor,
          sibshipDropHeight: DEFAULT_CANVAS_CONFIG.sibshipDropHeight,
        });
        break;
      case "rail":
        onSetShowGenerationRail(true);
        onSetGenerationRailMode("per-family");
        break;
    }
  };

  const meta = KIND_META[target.kind];
  const activeEdge = target.edgeId ? edges.find((e) => e.id === target.edgeId) : undefined;
  const activeRelationEdgeType =
    activeEdge &&
    (activeEdge.type === "couple" ||
      activeEdge.type === "consanguinity" ||
      activeEdge.type === "divorced" ||
      activeEdge.type === "separated")
      ? activeEdge.type
      : null;

  const content = (
    <div
      ref={popoverRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="false"
      aria-label={`${meta.title} settings`}
      data-testid={`quick-settings-${target.kind}`}
      className="fixed z-50 w-[280px] max-h-[calc(100dvh-24px)] overflow-y-auto rounded-xl border border-border bg-card shadow-md p-3.5 flex flex-col gap-3 outline-none animate-in fade-in zoom-in-95 duration-150"
      style={{ left: pos.x, top: pos.y }}
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-border/80">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-6 h-6 rounded-lg border border-border bg-muted flex items-center justify-center flex-shrink-0 text-foreground">
            {meta.icon}
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-xs font-semibold text-foreground leading-tight truncate">{meta.title}</span>
            <span className="text-[10px] text-muted-foreground leading-tight">{meta.scope}</span>
          </div>
        </div>
        <div className="flex items-center gap-1 flex-shrink-0">
          <button
            type="button"
            onClick={handleResetSection}
            title="Reset section defaults"
            aria-label="Reset defaults"
            className="inline-flex items-center gap-1 rounded-full px-1.5 py-1 text-[11px] font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Controls by target kind */}
      <div className="flex flex-col gap-3">
        {target.kind === "genotype" && (
          <>
            <QuickToggle
              label="Show genotypes"
              checked={config.showGenotypes}
              onChange={(checked) => updateConfig({ showGenotypes: checked })}
            />
            {config.showGenotypes && (
              <>
                <QuickSlider
                  label="Font size"
                  value={config.genotypeFontSize ?? 12}
                  min={8}
                  max={24}
                  onChange={(val) => applyGeometryConfig({ genotypeFontSize: val })}
                />
                <QuickSlider
                  label="Vertical offset"
                  value={config.genotypeOffset ?? 3}
                  min={0}
                  max={12}
                  onChange={(val) => applyGeometryConfig({ genotypeOffset: val })}
                />
                <div className="grid grid-cols-3 gap-2 pt-1 border-t border-border/60">
                  <QuickColorPicker
                    label="Mutant"
                    value={config.genotypeMutantColor}
                    fallback="#EF4444"
                    onChange={(hex) => updateConfig({ genotypeMutantColor: hex })}
                  />
                  <QuickColorPicker
                    label="Wild-type"
                    value={config.genotypeWildtypeColor}
                    fallback="#4B5563"
                    onChange={(hex) => updateConfig({ genotypeWildtypeColor: hex })}
                  />
                  <QuickColorPicker
                    label="Divider"
                    value={config.genotypeSeparatorColor}
                    fallback="#9CA3AF"
                    onChange={(hex) => updateConfig({ genotypeSeparatorColor: hex })}
                  />
                </div>
              </>
            )}
          </>
        )}

        {target.kind === "label" && (
          <>
            <QuickToggle label="Show auto-labels" checked={showAutoLabels} onChange={onSetShowAutoLabels} />
            <QuickSlider
              label="Label size"
              value={config.autoLabelFontSize ?? 12}
              min={6}
              max={18}
              onChange={(val) => updateConfig({ autoLabelFontSize: val })}
            />
            <QuickColorPicker
              label="Label color"
              value={config.autoLabelColor ?? ""}
              fallback="#6B7280"
              onChange={(hex) => updateConfig({ autoLabelColor: hex })}
              onClear={() => updateConfig({ autoLabelColor: "" })}
            />
            <QuickToggle
              label="Relationship labels"
              checked={config.showRelationshipLabels ?? true}
              onChange={(checked) => updateConfig({ showRelationshipLabels: checked })}
            />
          </>
        )}

        {target.kind === "age" && (
          <>
            <QuickToggle
              label="Show age & DOB"
              checked={config.showAge ?? true}
              onChange={(checked) => updateConfig({ showAge: checked })}
            />
            {(config.showAge ?? true) && (
              <QuickSlider
                label="Font size"
                value={config.ageFontSize ?? 10}
                min={6}
                max={18}
                onChange={(val) => updateConfig({ ageFontSize: val })}
              />
            )}
          </>
        )}

        {target.kind === "node" && (
          <>
            <QuickSlider
              label="Symbol size"
              value={config.nodeSize}
              min={28}
              max={64}
              step={2}
              onChange={(val) => applyGeometryConfig({ nodeSize: val })}
            />
            <QuickSlider
              label="Carrier dot radius"
              value={config.carrierDotRadius}
              min={3}
              max={8}
              onChange={(val) => updateConfig({ carrierDotRadius: val })}
            />
            <QuickColorPicker
              label="Symbol stroke"
              value={config.nodeStrokeColor}
              fallback="#000000"
              onChange={(hex) => updateConfig({ nodeStrokeColor: hex })}
              onClear={() => updateConfig({ nodeStrokeColor: "" })}
            />
          </>
        )}

        {target.kind === "edge" && (
          <>
            {activeEdge && activeRelationEdgeType && (
              <QuickSegmented
                label="Relationship type"
                options={EDGE_TYPE_OPTIONS}
                columns={2}
                value={activeRelationEdgeType}
                onChange={(nextType) => onUpdateEdgeType(activeEdge.id, nextType)}
              />
            )}
            <QuickSlider
              label="Line thickness"
              value={config.edgeWidthNormal}
              min={1}
              max={4}
              step={0.5}
              onChange={(val) => updateConfig({ edgeWidthNormal: val })}
            />
            <QuickColorPicker
              label="Line color"
              value={config.edgeColor}
              fallback="#000000"
              onChange={(hex) => updateConfig({ edgeColor: hex })}
            />
            <QuickToggle
              label="Crossing bridges"
              checked={config.showEdgeBridges !== false}
              onChange={(checked) => updateConfig({ showEdgeBridges: checked })}
            />
            {config.showEdgeBridges !== false && (
              <QuickSlider
                label="Bridge arc radius"
                value={config.edgeArcRadius ?? 6}
                min={3}
                max={12}
                onChange={(val) => updateConfig({ edgeArcRadius: val })}
              />
            )}
          </>
        )}

        {target.kind === "sibship" && (
          <>
            <QuickSlider
              label="Line thickness"
              value={config.edgeWidthNormal}
              min={1}
              max={4}
              step={0.5}
              onChange={(val) => updateConfig({ edgeWidthNormal: val })}
            />
            <QuickSlider
              label="Drop height"
              value={config.sibshipDropHeight ?? 30}
              min={16}
              max={60}
              step={2}
              onChange={(val) => updateConfig({ sibshipDropHeight: val })}
            />
            <QuickColorPicker
              label="Line color"
              value={config.edgeColor}
              fallback="#000000"
              onChange={(hex) => updateConfig({ edgeColor: hex })}
            />
          </>
        )}

        {target.kind === "rail" && (
          <>
            <QuickToggle label="Show generation rail" checked={showGenerationRail} onChange={onSetShowGenerationRail} />
            {showGenerationRail && (
              <QuickSegmented
                label="Rail alignment"
                options={[
                  { value: "per-family", label: "Per family" },
                  { value: "global", label: "Global" },
                ]}
                value={generationRailMode}
                onChange={onSetGenerationRailMode}
              />
            )}
          </>
        )}
      </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(content, document.body) : content;
}
