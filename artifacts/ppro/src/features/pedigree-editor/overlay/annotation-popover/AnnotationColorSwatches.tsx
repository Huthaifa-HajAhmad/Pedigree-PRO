import { ANNOTATION_COLORS } from "@/features/pedigree-editor/canvas/types";
import type { UpdateAnnotation } from "./types";

/** Preset colour dots, followed by a custom colour picker. */
export function AnnotationColorSwatches({ color, onUpdateAnnotation }: { color: string; onUpdateAnnotation: UpdateAnnotation }) {
  return (
    <div className="space-y-1.5">
      <span className="text-[10px] font-semibold text-foreground/80 block">Text Color</span>
      <div className="flex items-center gap-1.5 flex-wrap">
        {ANNOTATION_COLORS.map((c) => (
          <button
            type="button"
            key={c}
            onClick={() => onUpdateAnnotation({ color: c })}
            className="w-5 h-5 rounded-full flex-shrink-0 transition-all hover:scale-110 border border-border/50"
            style={{
              background: c,
              outline: color === c ? `2.5px solid ${c}` : "2px solid transparent",
              outlineOffset: 1.5,
            }}
            title={c}
          />
        ))}
        <label
          className="relative w-5 h-5 rounded-full overflow-hidden flex-shrink-0 transition-transform hover:scale-110 cursor-pointer"
          style={{
            boxShadow: "0 0 0 1px hsl(var(--border)/0.3)",
            background: "conic-gradient(red, yellow, lime, aqua, blue, magenta, red)",
          }}
          title="Custom color"
        >
          <input
            type="color"
            value={color}
            onChange={(e) => onUpdateAnnotation({ color: e.target.value })}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            style={{ padding: 0, border: "none", background: "none" }}
            aria-label="Custom color"
          />
        </label>
      </div>
    </div>
  );
}
