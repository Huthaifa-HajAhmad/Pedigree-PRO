import { ArrowUp, ArrowDown, Check, Trash2, Eye, EyeOff } from "lucide-react";
import React from "react";
import type { PedigreeAnnotation } from "@/features/pedigree-editor/canvas/types";
import { ANNOTATION_COLORS, ANNOTATION_SIZES, ANNOTATION_POSITIONS } from "@/features/pedigree-editor/canvas/types";

function isLightSwatch(hex: string): boolean {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.65;
}

export function AnnotationEditorPanel({
  annotation,
  isSelected,
  onSelect,
  onUpdate,
  onDelete,
  onReorder,
  isFirst = false,
  isLast = false,
}: {
  annotation: PedigreeAnnotation;
  isSelected: boolean;
  onSelect: () => void;
  onUpdate: (u: Partial<PedigreeAnnotation>) => void;
  onDelete: () => void;
  onReorder?: (direction: "up" | "down") => void;
  isFirst?: boolean;
  isLast?: boolean;
}) {
  const isCustomColor =
    Boolean(annotation.color) && !(ANNOTATION_COLORS as readonly string[]).includes(annotation.color);

  return (
    <div
      className={`flex flex-col gap-2.5 p-2.5 border rounded-xl transition-[background-color,border-color,box-shadow] duration-150 ${
        isSelected
          ? "border-primary/50 bg-primary/[0.04] shadow-xs"
          : "border-border/70 bg-muted/20 hover:border-border hover:bg-muted/30"
      }`}
    >
      {/* Header Row */}
      <div className="flex items-center gap-2 w-full">
        <span
          className="w-2.5 h-2.5 rounded-full flex-shrink-0"
          style={{
            background: annotation.color || "currentColor",
            boxShadow: "inset 0 0 0 1px oklch(0 0 0 / 0.16)",
          }}
        />

        <button
          type="button"
          onClick={onSelect}
          className={`flex-1 text-left text-xs truncate min-w-0 font-medium hover:text-primary transition-colors duration-150 focus-visible:outline-none ${
            annotation.hidden ? "opacity-50 line-through" : "text-foreground"
          }`}
          title={annotation.text || "Unnamed annotation"}
        >
          {annotation.text || "Untitled note"}
        </button>

        <div className="flex items-center gap-0.5 flex-shrink-0">
          {onReorder && (
            <button
              type="button"
              onClick={() => onReorder("up")}
              disabled={isFirst}
              aria-label="Move annotation up"
              className={`p-1 rounded-md transition-[transform,background-color,color] duration-150 active:scale-[0.94] ${
                isFirst
                  ? "text-muted-foreground/25 cursor-not-allowed"
                  : "text-muted-foreground hover:text-foreground hover:bg-accent/60"
              }`}
              title="Move stack up"
            >
              <ArrowUp className="w-3 h-3" />
            </button>
          )}

          {onReorder && (
            <button
              type="button"
              onClick={() => onReorder("down")}
              disabled={isLast}
              aria-label="Move annotation down"
              className={`p-1 rounded-md transition-[transform,background-color,color] duration-150 active:scale-[0.94] ${
                isLast
                  ? "text-muted-foreground/25 cursor-not-allowed"
                  : "text-muted-foreground hover:text-foreground hover:bg-accent/60"
              }`}
              title="Move stack down"
            >
              <ArrowDown className="w-3 h-3" />
            </button>
          )}

          <button
            type="button"
            onClick={() => onUpdate({ hidden: !annotation.hidden })}
            aria-label={annotation.hidden ? "Show annotation" : "Hide annotation"}
            className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-accent/60 transition-[transform,background-color,color] duration-150 active:scale-[0.94]"
            title={annotation.hidden ? "Show annotation" : "Hide annotation"}
          >
            {annotation.hidden ? <EyeOff className="w-3 h-3 text-muted-foreground/50" /> : <Eye className="w-3 h-3" />}
          </button>

          <button
            type="button"
            onClick={onDelete}
            aria-label="Remove annotation"
            className="p-1 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-[transform,background-color,color] duration-150 active:scale-[0.94]"
            title="Remove annotation"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Expanded Controls */}
      {isSelected && (
        <div className="space-y-3 pt-2.5 border-t border-border/50 text-xs">
          <div>
            <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
              Note Text
            </label>
            <input
              type="text"
              value={annotation.text}
              onChange={(e) => onUpdate({ text: e.target.value })}
              placeholder="Enter note text…"
              className="w-full h-8 bg-background border border-border/75 rounded-lg px-2.5 text-xs outline-none hover:border-border focus:border-primary/50 focus:ring-2 focus:ring-primary/15 transition-[border-color,box-shadow] duration-150"
            />
          </div>

          {/* Position Segmented Control */}
          <div>
            <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
              Position
            </span>
            <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-muted/50 border border-border/60">
              {ANNOTATION_POSITIONS.map((p) => {
                const isActive = annotation.position === p;
                return (
                  <button
                    key={p}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => onUpdate({ position: p })}
                    className={`py-1 rounded-md text-[10px] font-medium border transition-[transform,background-color,border-color,color] duration-150 active:scale-[0.96] ${
                      isActive
                        ? "bg-card text-primary border-border/80 shadow-xs font-semibold"
                        : "border-transparent text-muted-foreground hover:text-foreground hover:bg-card/50"
                    }`}
                  >
                    {p.charAt(0).toUpperCase() + p.slice(1)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Size Segmented Control */}
          <div>
            <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
              Size
            </span>
            <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-muted/50 border border-border/60">
              {ANNOTATION_SIZES.map((sz) => {
                const isActive = annotation.fontSize === sz.value;
                return (
                  <button
                    key={sz.value}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => onUpdate({ fontSize: sz.value })}
                    className={`py-1 rounded-md text-[10px] border transition-[transform,background-color,border-color,color] duration-150 active:scale-[0.96] ${
                      isActive
                        ? "bg-card text-primary border-border/80 shadow-xs font-semibold"
                        : "border-transparent text-muted-foreground hover:text-foreground hover:bg-card/50"
                    }`}
                  >
                    {sz.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Color Swatches */}
          <div>
            <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
              Color
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {ANNOTATION_COLORS.map((c) => {
                const isActive = annotation.color?.toLowerCase() === c.toLowerCase();
                return (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Set note color ${c}`}
                    aria-pressed={isActive}
                    onClick={() => onUpdate({ color: c })}
                    className={`w-6 h-6 rounded-full flex items-center justify-center transition-[transform,box-shadow] duration-150 hover:scale-105 active:scale-[0.94] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring ${
                      isActive ? "ring-2 ring-primary ring-offset-1 ring-offset-background" : ""
                    }`}
                    style={{
                      backgroundColor: c,
                      boxShadow: "inset 0 0 0 1px oklch(0 0 0 / 0.14)",
                    }}
                    title={c}
                  >
                    {isActive && (
                      <Check
                        className={`w-3 h-3 ${isLightSwatch(c) ? "text-slate-900" : "text-white"}`}
                        strokeWidth={2.5}
                      />
                    )}
                  </button>
                );
              })}
              <label
                className={`relative w-6 h-6 rounded-full overflow-hidden flex-shrink-0 transition-[transform,box-shadow] duration-150 hover:scale-105 active:scale-[0.94] cursor-pointer ${
                  isCustomColor ? "ring-2 ring-primary ring-offset-1 ring-offset-background" : ""
                }`}
                style={{
                  background: isCustomColor
                    ? annotation.color
                    : "conic-gradient(from 0deg, #ef4444, #f59e0b, #10b981, #3b82f6, #8b5cf6, #ec4899, #ef4444)",
                  boxShadow: "inset 0 0 0 1px oklch(0 0 0 / 0.14)",
                }}
                title="Custom annotation color"
              >
                <input
                  type="color"
                  value={annotation.color || "#000000"}
                  onChange={(e) => onUpdate({ color: e.target.value })}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  aria-label="Custom annotation color"
                />
              </label>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
