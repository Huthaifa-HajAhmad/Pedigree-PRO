// The four controls in the Annotation Defaults section: font size, font family, style and default position.
import { Check } from "lucide-react";
import { useCanvasSettings } from "@/pages/settings/useCanvasSettings";

const SELECTED_CLASS = "border-primary text-primary bg-primary/10";
const IDLE_CLASS = "border-border text-muted-foreground hover:border-primary";

const FONT_SIZES = [
  { l: "S", v: 10, name: "Small" },
  { l: "M", v: 12, name: "Medium" },
  { l: "L", v: 14, name: "Large" },
  { l: "XL", v: 16, name: "Extra large" },
];

export function AnnotationFontSizeRow() {
  const { config, updateConfig } = useCanvasSettings();
  const fontSize = config.annFontSize ?? 12;

  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-xs text-muted-foreground uppercase tracking-widest">Default Font Size</span>
        <span className="text-xs font-mono text-foreground">{fontSize}px</span>
      </div>
      <div className="flex gap-1">
        {FONT_SIZES.map((s) => (
          <button
            type="button"
            key={s.v}
            onClick={() => updateConfig("annFontSize", s.v)}
            aria-label={`${s.name} annotation font size`}
            aria-pressed={fontSize === s.v}
            className={`flex-1 py-1 rounded text-xs border transition-all ${fontSize === s.v ? SELECTED_CLASS : IDLE_CLASS}`}
          >
            {fontSize === s.v && <Check className="w-3 h-3 inline-block mr-1" aria-hidden="true" />}
            {s.l}
          </button>
        ))}
      </div>
    </div>
  );
}

const FONT_FAMILIES = [
  { id: "Inter, sans-serif", label: "Inter" },
  { id: "Arial, sans-serif", label: "Arial" },
  { id: "Calibri, sans-serif", label: "Calibri" },
  { id: "JetBrains Mono, monospace", label: "Mono" },
];

export function AnnotationFontFamilyRow() {
  const { config, updateConfig } = useCanvasSettings();
  const fontFamily = config.annFontFamily ?? "Inter, sans-serif";

  return (
    <div>
      <div className="text-xs text-muted-foreground uppercase tracking-widest mb-1.5">Font Family</div>
      <div className="grid grid-cols-2 gap-1">
        {FONT_FAMILIES.map((f) => (
          <button
            type="button"
            key={f.id}
            onClick={() => updateConfig("annFontFamily", f.id)}
            aria-pressed={fontFamily === f.id}
            className={`py-1 rounded text-xs border transition-all ${fontFamily === f.id ? SELECTED_CLASS : IDLE_CLASS}`}
            style={{ fontFamily: f.id }}
          >
            {fontFamily === f.id && <Check className="w-3 h-3 inline-block mr-1" aria-hidden="true" />}
            {f.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function AnnotationStyleRow() {
  const { config, updateConfig } = useCanvasSettings();
  const bold = config.annBold ?? true;
  const uppercase = config.annUppercase ?? false;

  return (
    <div>
      <div className="text-xs text-muted-foreground uppercase tracking-widest mb-1.5">Style</div>
      <div className="flex gap-1">
        <button
          type="button"
          onClick={() => updateConfig("annBold", !bold)}
          aria-pressed={bold}
          className={`flex-1 py-1 rounded text-xs border transition-all ${bold ? SELECTED_CLASS : IDLE_CLASS}`}
          style={{ fontWeight: bold ? 600 : 400 }}
        >
          {bold && <Check className="w-3 h-3 inline-block mr-1" aria-hidden="true" />}
          Bold
        </button>
        <button
          type="button"
          onClick={() => updateConfig("annUppercase", !uppercase)}
          aria-pressed={uppercase}
          className={`flex-1 py-1 rounded text-xs border transition-all ${uppercase ? SELECTED_CLASS : IDLE_CLASS}`}
          style={{ textTransform: uppercase ? "uppercase" : "none" }}
        >
          {uppercase && <Check className="w-3 h-3 inline-block mr-1" aria-hidden="true" />}
          Uppercase
        </button>
      </div>
    </div>
  );
}

const POSITIONS = ["above", "below", "left", "right"] as const;

export function AnnotationPositionRow() {
  const { config, updateConfig } = useCanvasSettings();
  const defaultPos = config.annDefaultPos ?? "below";

  return (
    <div>
      <div className="text-xs text-muted-foreground uppercase tracking-widest mb-1.5">Default Position</div>
      <div className="grid grid-cols-2 gap-1">
        {POSITIONS.map((p) => (
          <button
            type="button"
            key={p}
            onClick={() => updateConfig("annDefaultPos", p)}
            aria-pressed={defaultPos === p}
            className={`py-1 rounded text-xs border capitalize transition-all ${defaultPos === p ? SELECTED_CLASS : IDLE_CLASS}`}
          >
            {defaultPos === p && <Check className="w-3 h-3 inline-block mr-1" aria-hidden="true" />}
            {p.charAt(0).toUpperCase() + p.slice(1)}
          </button>
        ))}
      </div>
    </div>
  );
}
