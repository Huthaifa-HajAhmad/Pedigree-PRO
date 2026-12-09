// A heading with two swatches for a stroke colour: black, or a custom colour from a colour picker.
import { Check } from "lucide-react";

interface StrokeColorRowProps {
  heading: string;
  /** Names the thing being coloured, for screen readers, e.g. "node border" or "edge". */
  subject: string;
  color: string | undefined;
  onChange: (color: string) => void;
}

export function StrokeColorRow({ heading, subject, color, onChange }: StrokeColorRowProps) {
  const isBlack = !color || color === "#000000";

  return (
    <div>
      <div className="text-xs text-muted-foreground uppercase tracking-widest mb-1.5">{heading}</div>
      <div className="flex items-center gap-2">
        <button type="button"
          onClick={() => onChange("#000000")}
          className="w-7 h-7 rounded-full border border-border/50 flex-shrink-0 transition-all hover:scale-110 flex items-center justify-center"
          style={{ background: "#000000", outline: isBlack ? "2px solid hsl(var(--primary))" : "2px solid transparent", outlineOffset: 2 }}
          aria-label={`Black ${subject} color`}
          aria-pressed={isBlack}
          title="Black"
        >
          {isBlack && <Check className="w-3.5 h-3.5 text-white" aria-hidden="true" />}
        </button>
        <label className="relative w-7 h-7 rounded-full overflow-hidden flex-shrink-0 transition-all hover:scale-110 cursor-pointer"
          style={{
            boxShadow: "0 0 0 1px hsl(var(--border)/0.3)",
            background: "conic-gradient(red, yellow, lime, aqua, blue, magenta, red)",
            outline: color && color !== "#000000" ? "2px solid hsl(var(--primary))" : "2px solid transparent",
            outlineOffset: 2,
          }}
          title="Custom color"
        >
          <input
            type="color"
            value={color?.startsWith("hsl(") ? "#000000" : (color ?? "#000000")}
            onChange={(e) => onChange(e.target.value)}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            style={{ padding: 0, border: "none", background: "none" }}
            aria-label={`Custom ${subject} color`}
          />
        </label>
      </div>
    </div>
  );
}
