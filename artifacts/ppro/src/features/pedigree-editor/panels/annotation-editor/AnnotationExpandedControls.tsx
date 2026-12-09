import React from "react";
import type { PedigreeAnnotation } from "@/features/pedigree-editor/canvas/types";
import { ANNOTATION_COLORS, ANNOTATION_SIZES, ANNOTATION_POSITIONS } from "@/features/pedigree-editor/canvas/types";

type Update = (u: Partial<PedigreeAnnotation>) => void;

/** The controls shown under a selected note: text, position, size and colour. */
export function AnnotationExpandedControls({ annotation, onUpdate }: { annotation: PedigreeAnnotation; onUpdate: Update }) {
  return (
    <div className="space-y-3 pt-2 border-t border-border/40 text-xs animate-in fade-in slide-in-from-top-1 duration-200">
      <AnnotationTextField text={annotation.text} onUpdate={onUpdate} />

      <div className="grid grid-cols-2 gap-2">
        <AnnotationPositionField position={annotation.position} onUpdate={onUpdate} />
        <AnnotationSizeField fontSize={annotation.fontSize} onUpdate={onUpdate} />
      </div>

      <AnnotationColorField color={annotation.color} onUpdate={onUpdate} />
    </div>
  );
}

function AnnotationTextField({ text, onUpdate }: { text: string; onUpdate: Update }) {
  return (
    <div>
      <label className="text-[10px] text-muted-foreground uppercase tracking-wider block mb-1">Note Text</label>
      <input
        type="text"
        value={text}
        onChange={(e) => onUpdate({ text: e.target.value })}
        placeholder="Enter note text..."
        className="w-full bg-background border border-border/80 rounded-lg px-2.5 py-1.5 text-xs outline-none hover:bg-accent/20 focus:border-muted-foreground/45 focus-visible:ring-0 shadow-none transition-all duration-200"
      />
    </div>
  );
}

function AnnotationPositionField({ position, onUpdate }: { position: PedigreeAnnotation["position"]; onUpdate: Update }) {
  return (
    <div>
      <label className="text-[10px] text-muted-foreground uppercase tracking-wider block mb-1">Position</label>
      <select
        value={position}
        onChange={(e) => onUpdate({ position: e.target.value as any })}
        className="w-full bg-background border border-border/80 rounded-lg px-2 py-1.5 text-xs outline-none hover:bg-accent/20 focus:border-muted-foreground/45 focus-visible:ring-0 transition-all duration-200"
      >
        {ANNOTATION_POSITIONS.map((p) => (
          <option key={p} value={p}>
            {p.charAt(0).toUpperCase() + p.slice(1)}
          </option>
        ))}
      </select>
    </div>
  );
}

function AnnotationSizeField({ fontSize, onUpdate }: { fontSize: number; onUpdate: Update }) {
  return (
    <div>
      <label className="text-[10px] text-muted-foreground uppercase tracking-wider block mb-1">Size</label>
      <div className="flex bg-muted/60 p-0.5 rounded-lg border border-border/60 items-stretch w-full">
        {ANNOTATION_SIZES.map((sz, idx) => {
          const isActive = fontSize === sz.value;
          return (
            <React.Fragment key={sz.value}>
              {idx > 0 && <div className="w-[1px] h-3.5 bg-border/50 shrink-0 self-center" />}
              <button
                type="button"
                onClick={() => onUpdate({ fontSize: sz.value })}
                className={`flex-1 py-1 rounded-md text-[10px] border transition-all duration-200 ${
                  isActive
                    ? "bg-card text-primary border-border/75 shadow-xs font-bold"
                    : "border-transparent text-muted-foreground hover:text-foreground hover:bg-card/25"
                }`}
              >
                {sz.label}
              </button>
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
}

function AnnotationColorField({ color, onUpdate }: { color: string; onUpdate: Update }) {
  return (
    <div>
      <label className="text-[10px] text-muted-foreground uppercase tracking-wider block mb-1">Color</label>
      <div className="flex flex-wrap items-center gap-1.5">
        {ANNOTATION_COLORS.map((c) => {
          const isActive = color === c;
          return (
            <button
              key={c}
              type="button"
              onClick={() => onUpdate({ color: c })}
              className={`w-5.5 h-5.5 rounded-full border transition-all duration-200 hover:scale-115 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring flex items-center justify-center`}
              style={{
                backgroundColor: c,
                borderColor: isActive ? "hsl(var(--primary))" : "hsl(var(--border)/0.5)",
                boxShadow: isActive ? "0 0 0 1px hsl(var(--primary))" : "none",
              }}
              title={c}
            />
          );
        })}
        {/* Custom Color Input */}
        <label
          className="relative w-5.5 h-5.5 rounded-full overflow-hidden flex-shrink-0 transition-transform hover:scale-110 cursor-pointer border border-border/50"
          style={{
            background: "conic-gradient(red, yellow, lime, aqua, blue, magenta, red)",
            outline: !ANNOTATION_COLORS.includes(color as any) ? "2px solid hsl(var(--primary))" : "none",
            outlineOffset: 1,
          }}
          title="Custom color"
        >
          <input
            type="color"
            value={color || "#000000"}
            onChange={(e) => onUpdate({ color: e.target.value })}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            aria-label="Custom color"
          />
        </label>
      </div>
    </div>
  );
}
