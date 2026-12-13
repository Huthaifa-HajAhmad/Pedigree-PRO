import {
  ArrowDown,
  ArrowLeftRight,
  ArrowRight,
  ArrowUp,
  Check,
  ChevronRight,
  GitBranch,
  GitMerge,
  Link2,
  Palette,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import {
  ClinicalTypeGlyph,
  getSexShortLabel,
  renderMiniTraitIcon,
} from "@/features/pedigree-editor/overlay/add-sibling/types";
import { VIVID_CLINICAL_SWATCHES } from "@/features/pedigree-editor/panels/properties/NodeAppearanceSection";

const ICON_CLS = "w-3.5 h-3.5 flex-shrink-0";
type SubmenuId = "type" | "add" | "connect" | null;

export function ContextMenu({
  ctxNode,
  canvasEdges,
  canvasNodes,
  position,
  autoLabel,
  onClose,
  onSetNodeType,
  onToggleNodeProp,
  onAddContextNode,
  onDeleteSelected,
  onSetLinkMode,
  onOpenColorPicker,
  onSetNodeColor,
  selectedIds,
  onMarkAsTwins,
  onUnmarkTwins,
  onAlignSelected,
}: {
  ctxNode: PedigreeNode;
  canvasEdges: PedigreeEdge[];
  canvasNodes: PedigreeNode[];
  position: { x: number; y: number };
  autoLabel?: string;
  onClose: () => void;
  onSetNodeType: (nodeId: string, type: PedigreeNode["type"]) => void;
  onToggleNodeProp: (nodeId: string, prop: "affected" | "carrier" | "deceased" | "proband" | "stillbirth") => void;
  onAddContextNode: (relationship: "child" | "sibling" | "partner" | "parents") => void;
  onDeleteSelected: () => void;
  onSetLinkMode: (mode: "couple" | "parent-child" | "consanguinity", sourceId: string) => void;
  onOpenColorPicker: (nodeId: string) => void;
  onSetNodeColor?: (nodeId: string, color: string | undefined) => void;
  selectedIds?: Set<string>;
  onMarkAsTwins?: (nodeIds: string[], twinType: "m" | "d") => void;
  onUnmarkTwins?: (nodeIds: string[]) => void;
  onAlignSelected?: (axis: "x" | "y") => void;
}) {
  const isMale = ctxNode.type === "male";
  const isPregnancy = ctxNode.type === "pregnancy";
  const isSab = ctxNode.type === "sab";
  const isUnknown = ctxNode.type === "unknown";
  const isEndpoint = isPregnancy || isSab;
  const isMultiSelect = !!(selectedIds && selectedIds.size > 1 && selectedIds.has(ctxNode.id));

  const { partnerEdges, hasPartner, hasParents, hasChildren, otherProband } = useMemo(() => {
    const pEdges = canvasEdges.filter(
      (e) =>
        (e.type === "couple" || e.type === "consanguinity" || e.type === "divorced" || e.type === "separated") &&
        (e.sourceId === ctxNode.id || e.targetId === ctxNode.id),
    );
    return {
      partnerEdges: pEdges,
      hasPartner: pEdges.length > 0,
      hasParents: canvasEdges.some((e) => e.type === "parent-child" && e.targetId === ctxNode.id),
      hasChildren: canvasEdges.some((e) => e.type === "parent-child" && e.sourceId === ctxNode.id),
      otherProband: canvasNodes.find((n) => n.proband && n.id !== ctxNode.id),
    };
  }, [canvasEdges, canvasNodes, ctxNode.id]);

  const containerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const typeButtonRef = useRef<HTMLButtonElement>(null);
  const addButtonRef = useRef<HTMLButtonElement>(null);
  const connectButtonRef = useRef<HTMLButtonElement>(null);
  const flyoutRef = useRef<HTMLDivElement>(null);

  const [pos, setPos] = useState<{ x: number; y: number; maxHeight: number }>({
    x: position.x,
    y: position.y,
    maxHeight: 540,
  });
  const [openSubmenu, setOpenSubmenu] = useState<SubmenuId>(null);
  const openSubmenuRef = useRef<SubmenuId>(openSubmenu);
  openSubmenuRef.current = openSubmenu;
  const [flyoutPos, setFlyoutPos] = useState<{ top: number; left: number } | null>(null);

  const OPEN_DELAY = 75;
  const CLOSE_DELAY = 180;
  const hoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearHoverTimer = useCallback(() => {
    if (hoverTimerRef.current !== null) {
      clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
  }, []);

  const scheduleOpenSubmenu = useCallback(
    (id: Exclude<SubmenuId, null>) => {
      clearHoverTimer();
      hoverTimerRef.current = setTimeout(() => {
        setOpenSubmenu(id);
      }, OPEN_DELAY);
    },
    [clearHoverTimer],
  );

  const scheduleCloseSubmenu = useCallback(() => {
    clearHoverTimer();
    hoverTimerRef.current = setTimeout(() => {
      setOpenSubmenu(null);
    }, CLOSE_DELAY);
  }, [clearHoverTimer]);

  // Quadrant-aware dynamic viewport placement
  useLayoutEffect(() => {
    const menu = menuRef.current;
    const content = contentRef.current;
    if (!menu || !content) return;

    const updatePos = () => {
      const margin = 10;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const mw = menu.offsetWidth || 244;
      const mh = Math.min(content.scrollHeight + 14, vh - margin * 2);

      // Horizontal: prefer right of cursor, flip left if overflow
      let x = position.x;
      if (x + mw > vw - margin) {
        x = Math.max(margin, position.x - mw);
      }

      // Vertical: prefer below cursor, flip above if not enough space below and more room above
      const spaceBelow = vh - position.y - margin;
      const spaceAbove = position.y - margin;
      let y = position.y;
      if (mh > spaceBelow) {
        if (spaceAbove >= mh || spaceAbove > spaceBelow) {
          y = Math.max(margin, position.y - mh);
        } else {
          y = Math.max(margin, vh - mh - margin);
        }
      }

      setPos({ x, y, maxHeight: Math.max(180, vh - margin * 2) });
    };

    updatePos();
    const ro = new ResizeObserver(updatePos);
    ro.observe(content);
    return () => ro.disconnect();
  }, [position]);

  // Dynamic flyout placement clamped both horizontally and vertically
  useLayoutEffect(() => {
    if (!openSubmenu) {
      setFlyoutPos(null);
      return;
    }
    const trigger =
      openSubmenu === "type"
        ? typeButtonRef.current
        : openSubmenu === "add"
          ? addButtonRef.current
          : connectButtonRef.current;
    if (!trigger) return;

    const rect = trigger.getBoundingClientRect();
    const flyoutWidth = openSubmenu === "add" ? 216 : 204;
    const flyoutHeight = openSubmenu === "type" ? 190 : openSubmenu === "add" ? 156 : 120;
    const margin = 8;
    const goesOffRight = rect.right + 6 + flyoutWidth > window.innerWidth - margin;
    const left = goesOffRight ? Math.max(margin, rect.left - flyoutWidth - 6) : rect.right + 6;
    const top = Math.max(margin, Math.min(rect.top - 4, window.innerHeight - flyoutHeight - margin));
    setFlyoutPos({ top, left });
  }, [openSubmenu]);

  useEffect(() => {
    if (!openSubmenu || !flyoutPos) return;
    const first = flyoutRef.current?.querySelector<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])');
    first?.focus({ preventScroll: true });
  }, [openSubmenu, flyoutPos]);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    menuRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    const menu = menuRef.current;
    if (!container || !menu) return;

    const returnFocusToTrigger = (sub: SubmenuId) => {
      if (sub === "type") typeButtonRef.current?.focus();
      else if (sub === "add") addButtonRef.current?.focus();
      else if (sub === "connect") connectButtonRef.current?.focus();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const flyoutItems = flyoutRef.current
        ? Array.from(flyoutRef.current.querySelectorAll<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])'))
        : [];

      if (
        openSubmenuRef.current &&
        flyoutItems.length > 0 &&
        flyoutRef.current?.contains(document.activeElement as Node)
      ) {
        const idx = flyoutItems.indexOf(document.activeElement as HTMLElement);
        if (e.key === "ArrowDown") {
          e.preventDefault();
          e.stopPropagation();
          flyoutItems[Math.min(idx + 1, flyoutItems.length - 1)]?.focus();
          return;
        }
        if (e.key === "ArrowUp") {
          e.preventDefault();
          e.stopPropagation();
          flyoutItems[Math.max(idx - 1, 0)]?.focus();
          return;
        }
        if (e.key === "Home") {
          e.preventDefault();
          e.stopPropagation();
          flyoutItems[0]?.focus();
          return;
        }
        if (e.key === "End") {
          e.preventDefault();
          e.stopPropagation();
          flyoutItems[flyoutItems.length - 1]?.focus();
          return;
        }
        if (e.key === "Escape" || e.key === "ArrowLeft") {
          e.preventDefault();
          e.stopPropagation();
          const prev = openSubmenuRef.current;
          setOpenSubmenu(null);
          returnFocusToTrigger(prev);
          return;
        }
      }

      const items = Array.from(menu.querySelectorAll<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])'));
      if (items.length === 0) return;
      const currentIndex = items.indexOf(document.activeElement as HTMLElement);

      if (e.key === "ArrowDown") {
        e.preventDefault();
        e.stopPropagation();
        items[Math.min(currentIndex + 1, items.length - 1)]?.focus();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        e.stopPropagation();
        items[Math.max(currentIndex - 1, 0)]?.focus();
      } else if (e.key === "ArrowRight") {
        if (document.activeElement === typeButtonRef.current) {
          e.preventDefault();
          e.stopPropagation();
          setOpenSubmenu("type");
        } else if (document.activeElement === addButtonRef.current) {
          e.preventDefault();
          e.stopPropagation();
          setOpenSubmenu("add");
        } else if (document.activeElement === connectButtonRef.current) {
          e.preventDefault();
          e.stopPropagation();
          setOpenSubmenu("connect");
        }
      } else if (e.key === "Home") {
        e.preventDefault();
        e.stopPropagation();
        items[0]?.focus();
      } else if (e.key === "End") {
        e.preventDefault();
        e.stopPropagation();
        items[items.length - 1]?.focus();
      } else if (e.key === "Tab") {
        e.preventDefault();
        e.stopPropagation();
        if (e.shiftKey) {
          items[currentIndex <= 0 ? items.length - 1 : currentIndex - 1]?.focus();
        } else {
          items[currentIndex >= items.length - 1 ? 0 : currentIndex + 1]?.focus();
        }
      } else if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        if (openSubmenuRef.current) {
          const prev = openSubmenuRef.current;
          setOpenSubmenu(null);
          returnFocusToTrigger(prev);
          return;
        }
        onCloseRef.current();
      }
    };

    container.addEventListener("keydown", onKeyDown);
    const onResize = () => {
      clearHoverTimer();
      setOpenSubmenu(null);
      onCloseRef.current();
    };
    window.addEventListener("resize", onResize);
    return () => {
      container.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onResize);
      clearHoverTimer();
    };
  }, [clearHoverTimer]);

  const itemCls =
    "w-full text-left px-2.5 py-1.5 rounded-lg text-xs text-foreground hover:bg-accent transition-[background-color,color,transform] duration-150 active:scale-[0.98] flex items-center gap-2 focus-visible:outline-none focus-visible:bg-accent cursor-pointer";
  const activeItemCls =
    "w-full text-left px-2.5 py-1.5 rounded-lg text-xs bg-primary/10 text-primary font-medium hover:bg-primary/15 transition-[background-color,color,transform] duration-150 active:scale-[0.98] flex items-center gap-2 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring cursor-pointer";
  const dangerItemCls =
    "w-full text-left px-2.5 py-1.5 rounded-lg text-xs text-destructive hover:bg-destructive/10 transition-[background-color,color,transform] duration-150 active:scale-[0.98] flex items-center gap-2 focus-visible:outline-none focus-visible:bg-destructive/10 cursor-pointer";
  const disabledItemCls =
    "w-full text-left px-2.5 py-1.5 rounded-lg text-xs text-muted-foreground opacity-45 cursor-not-allowed flex items-center gap-2";

  const chipCls = (active: boolean, disabled?: boolean) =>
    disabled
      ? "px-2 py-1.5 rounded-lg border border-border/50 bg-muted/30 text-[11px] text-muted-foreground opacity-45 cursor-not-allowed flex items-center gap-1.5 min-w-0"
      : active
        ? "px-2 py-1.5 rounded-lg border border-primary/35 bg-primary/10 text-primary font-medium text-[11px] hover:bg-primary/15 transition-[background-color,border-color,transform] duration-150 active:scale-[0.96] flex items-center gap-1.5 min-w-0 cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        : "px-2 py-1.5 rounded-lg border border-border/70 bg-background/80 text-foreground text-[11px] hover:bg-accent hover:border-border transition-[background-color,border-color,transform] duration-150 active:scale-[0.96] flex items-center gap-1.5 min-w-0 cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring";

  const sep = <div className="border-t border-border/60 my-1" />;

  const contextSummary = [
    hasPartner && `${partnerEdges.length} partner${partnerEdges.length > 1 ? "s" : ""}`,
    hasParents && "has parents",
    hasChildren && "has children",
  ]
    .filter(Boolean)
    .join(" · ");

  const headerTitle = ctxNode.label
    ? ctxNode.label
    : autoLabel
      ? `${autoLabel} · ${getSexShortLabel(ctxNode.type)}`
      : getSexShortLabel(ctxNode.type);

  const typeOptions: Array<{
    key: PedigreeNode["type"];
    label: string;
    isCurrent: boolean;
    invalid?: boolean;
    title?: string;
  }> = [
    { key: "male", label: "Male", isCurrent: ctxNode.type === "male" },
    { key: "female", label: "Female", isCurrent: ctxNode.type === "female" },
    {
      key: "unknown",
      label: "Unknown sex",
      isCurrent: ctxNode.type === "unknown",
      invalid: ctxNode.type !== "unknown" && hasChildren,
      title: hasChildren ? "Nodes with children cannot be unknown sex" : undefined,
    },
    {
      key: "pregnancy",
      label: "Pregnancy",
      isCurrent: ctxNode.type === "pregnancy",
      invalid: ctxNode.type !== "pregnancy" && (isMale || isSab || hasChildren),
      title: isMale
        ? "Males cannot carry a pregnancy"
        : hasChildren
          ? "Nodes with children cannot be pregnancy"
          : undefined,
    },
    {
      key: "sab",
      label: isPregnancy ? "Mark as Loss (SAB)" : "Spontaneous Abortion (SAB)",
      isCurrent: ctxNode.type === "sab",
      invalid: ctxNode.type !== "sab" && hasChildren,
      title: hasChildren ? "Nodes with children cannot be SAB" : undefined,
    },
  ];

  const handleQuickColor = (hex: string | undefined) => {
    if (onSetNodeColor) {
      onSetNodeColor(ctxNode.id, hex);
      onClose();
    } else {
      onClose();
      onOpenColorPicker(ctxNode.id);
    }
  };

  return (
    <>
      <div
        data-testid="context-menu-backdrop"
        className="fixed inset-0 z-40"
        onClick={() => {
          clearHoverTimer();
          setOpenSubmenu(null);
          onClose();
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          clearHoverTimer();
          onClose();
        }}
        role="presentation"
      />
      <div ref={containerRef}>
        <div
          className="fixed z-50 w-[244px] overflow-y-auto border border-border/80 rounded-xl shadow-2xl bg-popover text-popover-foreground p-1.5 outline-none"
          ref={menuRef}
          role="menu"
          aria-label="Node context menu"
          tabIndex={0}
          style={{ left: pos.x, top: pos.y, maxHeight: pos.maxHeight }}
        >
          <div ref={contentRef} className="space-y-0.5">
            {/* Header */}
            {isMultiSelect ? (
              <div className="px-2 py-1.5 mb-1 border-b border-border/70 flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-primary/10 border border-primary/20 text-primary flex items-center justify-center shrink-0">
                  <Palette className="w-3.5 h-3.5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-foreground truncate">Multiple Selection</div>
                  <div className="text-[11px] text-muted-foreground tabular-nums">
                    {selectedIds?.size} individuals selected
                  </div>
                </div>
              </div>
            ) : (
              <div className="px-2 py-1.5 mb-1 border-b border-border/70 flex items-center gap-2">
                <div
                  className="w-7 h-7 rounded-lg bg-muted/55 border border-border/70 flex items-center justify-center shrink-0"
                  style={ctxNode.color ? { color: ctxNode.color } : undefined}
                >
                  {ctxNode.affected ? (
                    renderMiniTraitIcon(ctxNode.type, "affected", 14)
                  ) : (
                    <ClinicalTypeGlyph type={ctxNode.type} size={14} />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-foreground truncate">{headerTitle}</div>
                  {contextSummary && <div className="text-[11px] text-muted-foreground truncate">{contextSummary}</div>}
                </div>
              </div>
            )}

            {/* Flyout Submenu Triggers: Set Type, Add Relatives, Connect */}
            <button
              ref={typeButtonRef}
              type="button"
              role="menuitem"
              className={openSubmenu === "type" ? activeItemCls : itemCls}
              onClick={() => setOpenSubmenu((v) => (v === "type" ? null : "type"))}
              onMouseEnter={() => scheduleOpenSubmenu("type")}
              onMouseLeave={scheduleCloseSubmenu}
              aria-haspopup="menu"
              aria-expanded={openSubmenu === "type"}
            >
              <ClinicalTypeGlyph type={ctxNode.type} size={14} className="text-muted-foreground" />
              <span className="flex-1 truncate">{isMultiSelect ? "Set Type for Selected" : "Set Type"}</span>
              <span className="text-[10px] text-muted-foreground">{getSexShortLabel(ctxNode.type)}</span>
              <ChevronRight className="w-3.5 h-3.5 text-muted-foreground/70" aria-hidden="true" />
            </button>

            {!isMultiSelect && (
              <button
                ref={addButtonRef}
                type="button"
                role="menuitem"
                className={openSubmenu === "add" ? activeItemCls : itemCls}
                onClick={() => setOpenSubmenu((v) => (v === "add" ? null : "add"))}
                onMouseEnter={() => scheduleOpenSubmenu("add")}
                onMouseLeave={scheduleCloseSubmenu}
                aria-haspopup="menu"
                aria-expanded={openSubmenu === "add"}
              >
                <ArrowDown className={`${ICON_CLS} text-muted-foreground`} aria-hidden="true" />
                <span className="flex-1">Add Relatives</span>
                <ChevronRight className="w-3.5 h-3.5 text-muted-foreground/70" aria-hidden="true" />
              </button>
            )}

            {!isMultiSelect && (
              <button
                ref={connectButtonRef}
                type="button"
                role="menuitem"
                aria-disabled={isEndpoint || undefined}
                className={isEndpoint ? disabledItemCls : openSubmenu === "connect" ? activeItemCls : itemCls}
                onClick={() => {
                  if (isEndpoint) return;
                  setOpenSubmenu((v) => (v === "connect" ? null : "connect"));
                }}
                onMouseEnter={() => {
                  if (!isEndpoint) scheduleOpenSubmenu("connect");
                }}
                onMouseLeave={scheduleCloseSubmenu}
                aria-haspopup="menu"
                aria-expanded={openSubmenu === "connect"}
              >
                <Link2 className={`${ICON_CLS} text-muted-foreground`} aria-hidden="true" />
                <span className="flex-1">Connect</span>
                {isEndpoint ? (
                  <span className="text-[10px]">N/A</span>
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 text-muted-foreground/70" aria-hidden="true" />
                )}
              </button>
            )}

            {/* Inline 1-Click Quick Color Strip */}
            <div className="px-2 py-1.5">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {isMultiSelect ? "Fill Selected" : "Fill Color"}
                </span>
                <button
                  type="button"
                  role="menuitem"
                  data-testid="ctx-more-colors"
                  onClick={() => {
                    onClose();
                    onOpenColorPicker(ctxNode.id);
                  }}
                  className="text-[10px] font-medium text-primary hover:underline rounded px-1 -mr-1 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring cursor-pointer"
                >
                  More…
                </button>
              </div>
              <div className="flex items-center justify-between gap-1">
                <button
                  type="button"
                  role="menuitem"
                  aria-label="Default ink fill"
                  title="Default ink"
                  onClick={() => handleQuickColor(undefined)}
                  className={`w-5 h-5 rounded-full flex items-center justify-center transition-transform duration-150 hover:scale-110 active:scale-[0.94] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-popover cursor-pointer ${
                    !ctxNode.color ? "ring-2 ring-primary ring-offset-1 ring-offset-popover" : ""
                  }`}
                  style={{
                    background: "linear-gradient(135deg, hsl(var(--foreground)) 50%, hsl(var(--card)) 50%)",
                    boxShadow: "inset 0 0 0 1px oklch(0 0 0 / 0.18)",
                  }}
                />
                {VIVID_CLINICAL_SWATCHES.map((swatch) => {
                  const isSelected = ctxNode.color?.toLowerCase() === swatch.hex.toLowerCase();
                  const marksAffectedHint = !ctxNode.affected && !ctxNode.shading ? " (marks affected)" : "";
                  return (
                    <button
                      key={swatch.hex}
                      type="button"
                      role="menuitem"
                      data-testid={`ctx-swatch-${swatch.hex.slice(1)}`}
                      aria-label={`${swatch.name} fill${marksAffectedHint}`}
                      title={`${swatch.name}${marksAffectedHint}`}
                      onClick={() => handleQuickColor(swatch.hex)}
                      className={`w-5 h-5 rounded-full flex items-center justify-center transition-transform duration-150 hover:scale-110 active:scale-[0.94] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-popover cursor-pointer ${
                        isSelected ? "ring-2 ring-primary ring-offset-1 ring-offset-popover" : ""
                      }`}
                      style={{
                        backgroundColor: swatch.hex,
                        boxShadow: "inset 0 0 0 1px oklch(0 0 0 / 0.14)",
                      }}
                    >
                      {isSelected && <Check className="w-2.5 h-2.5 text-white" strokeWidth={3} aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {sep}

            {/* Compact 2-Column Clinical Status Toggle Grid */}
            <div className="px-1.5 pt-1 pb-1">
              <div className="px-1 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Clinical Status
              </div>
              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  role="menuitem"
                  className={chipCls(!!ctxNode.affected)}
                  onClick={() => {
                    onToggleNodeProp(ctxNode.id, "affected");
                    onClose();
                  }}
                >
                  <span className={ctxNode.affected ? "text-primary" : "text-muted-foreground"}>
                    {renderMiniTraitIcon(ctxNode.type, "affected", 13)}
                  </span>
                  <span className="truncate flex-1 text-left">Affected</span>
                  {ctxNode.affected && <Check className="w-3 h-3 shrink-0" aria-hidden="true" />}
                </button>

                <button
                  type="button"
                  role="menuitem"
                  aria-disabled={isSab || undefined}
                  title={isSab ? "SABs are not marked as carriers" : undefined}
                  className={chipCls(!!ctxNode.carrier, isSab)}
                  onClick={() => {
                    if (isSab) return;
                    onToggleNodeProp(ctxNode.id, "carrier");
                    onClose();
                  }}
                >
                  <span className={ctxNode.carrier ? "text-primary" : "text-muted-foreground"}>
                    {renderMiniTraitIcon(ctxNode.type, "carrier", 13)}
                  </span>
                  <span className="truncate flex-1 text-left">Carrier</span>
                  {ctxNode.carrier && !isSab && <Check className="w-3 h-3 shrink-0" aria-hidden="true" />}
                </button>

                <button
                  type="button"
                  role="menuitem"
                  aria-disabled={isEndpoint || undefined}
                  title={isPregnancy ? "Deceased pregnancy should be SAB" : isSab ? "SAB implies deceased" : undefined}
                  className={chipCls(!!ctxNode.deceased, isEndpoint)}
                  onClick={() => {
                    if (isEndpoint) return;
                    onToggleNodeProp(ctxNode.id, "deceased");
                    onClose();
                  }}
                >
                  <span className={ctxNode.deceased ? "text-primary" : "text-muted-foreground"}>
                    {renderMiniTraitIcon(ctxNode.type, "deceased", 13)}
                  </span>
                  <span className="truncate flex-1 text-left">Deceased</span>
                  {ctxNode.deceased && !isEndpoint && <Check className="w-3 h-3 shrink-0" aria-hidden="true" />}
                </button>

                {!isEndpoint && (
                  <button
                    type="button"
                    role="menuitem"
                    className={chipCls(!!ctxNode.stillbirth)}
                    onClick={() => {
                      onToggleNodeProp(ctxNode.id, "stillbirth");
                      onClose();
                    }}
                  >
                    <span className={ctxNode.stillbirth ? "text-primary" : "text-muted-foreground"}>
                      {renderMiniTraitIcon(ctxNode.type, "stillbirth", 13)}
                    </span>
                    <span className="truncate flex-1 text-left">Stillbirth</span>
                    {ctxNode.stillbirth && <Check className="w-3 h-3 shrink-0" aria-hidden="true" />}
                  </button>
                )}

                {!isSab && !isMultiSelect && (
                  <button
                    type="button"
                    role="menuitem"
                    className={`${chipCls(!!ctxNode.proband)} ${!isEndpoint ? "col-span-2" : ""}`}
                    onClick={() => {
                      onToggleNodeProp(ctxNode.id, "proband");
                      onClose();
                    }}
                  >
                    <span className={ctxNode.proband ? "text-primary" : "text-muted-foreground"}>
                      {renderMiniTraitIcon(ctxNode.type, "proband", 13)}
                    </span>
                    <span className="truncate flex-1 text-left">
                      {ctxNode.proband ? "Proband" : otherProband ? "Set Proband (replace)" : "Set as Proband"}
                    </span>
                    {ctxNode.proband && <Check className="w-3 h-3 shrink-0" aria-hidden="true" />}
                  </button>
                )}
              </div>
            </div>

            {/* Align Selected Nodes */}
            {isMultiSelect && onAlignSelected && (
              <>
                {sep}
                <div className="px-1.5 py-0.5 grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    role="menuitem"
                    className={chipCls(false)}
                    onClick={() => {
                      onAlignSelected("x");
                      onClose();
                    }}
                  >
                    <ArrowDown className="w-3 h-3 text-muted-foreground -rotate-90 shrink-0" aria-hidden="true" />
                    <span className="truncate">Align X</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className={chipCls(false)}
                    onClick={() => {
                      onAlignSelected("y");
                      onClose();
                    }}
                  >
                    <ArrowDown className="w-3 h-3 text-muted-foreground shrink-0" aria-hidden="true" />
                    <span className="truncate">Align Y</span>
                  </button>
                </div>
              </>
            )}

            {/* Twins */}
            {(() => {
              if (!selectedIds || !onMarkAsTwins || !onUnmarkTwins) return null;
              const siblingSet = new Set<string>();
              const ctxParents = new Set(
                canvasEdges
                  .filter((e) => e.type === "parent-child" && e.targetId === ctxNode.id)
                  .map((e) => e.sourceId),
              );
              if (ctxParents.size === 0) return null;
              for (const sid of selectedIds) {
                if (sid === ctxNode.id) continue;
                const pids = canvasEdges
                  .filter((e) => e.type === "parent-child" && e.targetId === sid)
                  .map((e) => e.sourceId);
                if (pids.length > 0 && pids.some((p) => ctxParents.has(p))) siblingSet.add(sid);
              }
              if (siblingSet.size === 0) return null;
              const allSibs = [ctxNode.id, ...siblingSet];
              const existingEdge = canvasEdges.find(
                (e) => e.type === "parent-child" && e.twinGroup && allSibs.includes(e.targetId),
              );
              return (
                <>
                  {sep}
                  {existingEdge ? (
                    <button
                      type="button"
                      role="menuitem"
                      className={itemCls}
                      onClick={() => {
                        onUnmarkTwins(allSibs);
                        onClose();
                      }}
                    >
                      <GitBranch className={`${ICON_CLS} text-muted-foreground`} aria-hidden="true" />
                      <span>Remove twin marking</span>
                    </button>
                  ) : (
                    <div className="px-1.5 py-0.5 grid grid-cols-2 gap-1">
                      <button
                        type="button"
                        role="menuitem"
                        className={chipCls(false)}
                        onClick={() => {
                          onMarkAsTwins(allSibs, "m");
                          onClose();
                        }}
                      >
                        <GitBranch className="w-3 h-3 text-muted-foreground shrink-0" aria-hidden="true" />
                        <span className="truncate">MZ Twins</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        className={chipCls(false)}
                        onClick={() => {
                          onMarkAsTwins(allSibs, "d");
                          onClose();
                        }}
                      >
                        <GitBranch className="w-3 h-3 text-muted-foreground shrink-0" aria-hidden="true" />
                        <span className="truncate">DZ Twins</span>
                      </button>
                    </div>
                  )}
                </>
              );
            })()}

            {sep}

            {/* Danger */}
            <button
              type="button"
              role="menuitem"
              className={dangerItemCls}
              onClick={() => {
                onClose();
                onDeleteSelected();
              }}
            >
              <Trash2 className={ICON_CLS} aria-hidden="true" />
              <span className="flex-1">{isMultiSelect ? "Delete Selected" : "Delete"}</span>
              <kbd className="font-mono text-[10px] opacity-70">Del</kbd>
            </button>
          </div>
        </div>

        {/* Active Flyout Submenu (portaled-style fixed overlay) */}
        {openSubmenu && flyoutPos && (
          <div
            ref={flyoutRef}
            role="menu"
            aria-label={
              openSubmenu === "type"
                ? "Node type options"
                : openSubmenu === "add"
                  ? "Add relative options"
                  : "Connection link options"
            }
            className="fixed z-50 p-1 border border-border/80 rounded-xl shadow-xl bg-popover text-popover-foreground space-y-0.5"
            style={{
              left: flyoutPos.left,
              top: flyoutPos.top,
              width: openSubmenu === "add" ? 216 : 204,
            }}
            onMouseEnter={clearHoverTimer}
            onMouseLeave={scheduleCloseSubmenu}
          >
            {openSubmenu === "type" &&
              typeOptions.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  role="menuitem"
                  aria-disabled={opt.invalid || undefined}
                  title={opt.title}
                  className={opt.invalid ? disabledItemCls : opt.isCurrent ? activeItemCls : itemCls}
                  onClick={() => {
                    if (opt.invalid) return;
                    if (!opt.isCurrent) onSetNodeType(ctxNode.id, opt.key);
                    onClose();
                  }}
                >
                  <ClinicalTypeGlyph
                    type={opt.key}
                    size={13}
                    className={opt.isCurrent ? "text-primary" : "text-muted-foreground"}
                  />
                  <span className="flex-1 truncate">{opt.label}</span>
                  {opt.isCurrent ? (
                    <Check className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                  ) : opt.invalid ? (
                    <span className="text-[10px] text-muted-foreground">N/A</span>
                  ) : null}
                </button>
              ))}

            {openSubmenu === "add" && (
              <>
                {!isEndpoint && !isUnknown ? (
                  <button
                    type="button"
                    role="menuitem"
                    className={itemCls}
                    onClick={() => {
                      onAddContextNode("child");
                      onClose();
                    }}
                  >
                    <ArrowDown className={`${ICON_CLS} text-muted-foreground`} aria-hidden="true" />
                    <span className="flex-1">Add Child</span>
                    <kbd className="font-mono text-[10px] text-muted-foreground bg-muted px-1 rounded">C</kbd>
                  </button>
                ) : (
                  <button type="button" role="menuitem" aria-disabled="true" className={disabledItemCls}>
                    <ArrowDown className={ICON_CLS} aria-hidden="true" />
                    <span className="flex-1">Add Child</span>
                    <span className="text-[10px]">N/A</span>
                  </button>
                )}

                {!isEndpoint && !isUnknown ? (
                  <button
                    type="button"
                    role="menuitem"
                    className={itemCls}
                    onClick={() => {
                      onAddContextNode("partner");
                      onClose();
                    }}
                  >
                    <ArrowRight className={`${ICON_CLS} text-muted-foreground`} aria-hidden="true" />
                    <span className="flex-1">{hasPartner ? "Add Another Partner" : "Add Partner"}</span>
                    <kbd className="font-mono text-[10px] text-muted-foreground bg-muted px-1 rounded">R</kbd>
                  </button>
                ) : (
                  <button type="button" role="menuitem" aria-disabled="true" className={disabledItemCls}>
                    <ArrowRight className={ICON_CLS} aria-hidden="true" />
                    <span className="flex-1">Add Partner</span>
                    <span className="text-[10px]">N/A</span>
                  </button>
                )}

                <button
                  type="button"
                  role="menuitem"
                  className={itemCls}
                  onClick={() => {
                    onAddContextNode("sibling");
                    onClose();
                  }}
                >
                  <ArrowLeftRight className={`${ICON_CLS} text-muted-foreground`} aria-hidden="true" />
                  <span className="flex-1">Add Siblings…</span>
                  <kbd className="font-mono text-[10px] text-muted-foreground bg-muted px-1 rounded">B</kbd>
                </button>

                {!hasParents && !isEndpoint ? (
                  <button
                    type="button"
                    role="menuitem"
                    className={itemCls}
                    onClick={() => {
                      onAddContextNode("parents");
                      onClose();
                    }}
                  >
                    <ArrowUp className={`${ICON_CLS} text-muted-foreground`} aria-hidden="true" />
                    <span className="flex-1">Add Parents</span>
                  </button>
                ) : (
                  <button type="button" role="menuitem" aria-disabled="true" className={disabledItemCls}>
                    <ArrowUp className={ICON_CLS} aria-hidden="true" />
                    <span className="flex-1">Add Parents</span>
                    <span className="text-[10px]">N/A</span>
                  </button>
                )}
              </>
            )}

            {openSubmenu === "connect" && (
              <>
                <button
                  type="button"
                  role="menuitem"
                  className={itemCls}
                  onClick={() => {
                    onSetLinkMode("couple", ctxNode.id);
                    onClose();
                  }}
                >
                  <Link2 className={`${ICON_CLS} text-muted-foreground`} aria-hidden="true" />
                  <span>Couple link…</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className={itemCls}
                  onClick={() => {
                    onSetLinkMode("parent-child", ctxNode.id);
                    onClose();
                  }}
                >
                  <GitBranch className={`${ICON_CLS} text-muted-foreground`} aria-hidden="true" />
                  <span>Parent → Child…</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className={itemCls}
                  onClick={() => {
                    onSetLinkMode("consanguinity", ctxNode.id);
                    onClose();
                  }}
                >
                  <GitMerge className={`${ICON_CLS} text-muted-foreground`} aria-hidden="true" />
                  <span>Consanguinity…</span>
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </>
  );
}
