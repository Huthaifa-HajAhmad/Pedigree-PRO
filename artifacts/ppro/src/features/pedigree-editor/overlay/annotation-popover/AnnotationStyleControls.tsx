import type { PedigreeAnnotation } from "@/features/pedigree-editor/canvas/types";
import type { UpdateAnnotation } from "./types";

/** Font size slider and the bold / italic / uppercase toggles, side by side. */
export function AnnotationStyleControls({
  annotation, resolvedBold, resolvedUppercase, onUpdateAnnotation, toggleBold, toggleUppercase,
}: {
  annotation: PedigreeAnnotation;
  resolvedBold: boolean;
  resolvedUppercase: boolean;
  onUpdateAnnotation: UpdateAnnotation;
  toggleBold: () => void;
  toggleUppercase: () => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <FontSizeSlider fontSize={annotation.fontSize} onUpdateAnnotation={onUpdateAnnotation} />
      <FormattingButtons
        italic={!!annotation.italic}
        resolvedBold={resolvedBold}
        resolvedUppercase={resolvedUppercase}
        toggleBold={toggleBold}
        toggleItalic={() => onUpdateAnnotation({ italic: !annotation.italic })}
        toggleUppercase={toggleUppercase}
      />
    </div>
  );
}

function FontSizeSlider({ fontSize, onUpdateAnnotation }: { fontSize: number; onUpdateAnnotation: UpdateAnnotation }) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <label htmlFor="quick-ann-size" className="text-[10px] font-semibold text-foreground/80">Font Size</label>
        <span className="text-[10px] font-mono text-muted-foreground">{fontSize}px</span>
      </div>
      <div className="flex items-center h-8">
        <input
          id="quick-ann-size"
          type="range"
          min={8}
          max={24}
          step={1}
          value={fontSize}
          onChange={(e) => onUpdateAnnotation({ fontSize: Number(e.target.value) })}
          className="w-full cursor-pointer border-none outline-none focus-visible:ring-1 focus-visible:ring-primary"
        />
      </div>
    </div>
  );
}

function FormattingButtons({
  italic, resolvedBold, resolvedUppercase, toggleBold, toggleItalic, toggleUppercase,
}: {
  italic: boolean;
  resolvedBold: boolean;
  resolvedUppercase: boolean;
  toggleBold: () => void;
  toggleItalic: () => void;
  toggleUppercase: () => void;
}) {
  return (
    <div className="space-y-1">
      <span className="text-[10px] font-semibold text-foreground/80 block">Formatting</span>
      <div className="flex items-center gap-1 h-8">
        <button
          type="button"
          onClick={toggleBold}
          className={`flex-1 h-7 rounded-md text-xs font-bold border transition-all ${
            resolvedBold
              ? "border-primary bg-primary/10 text-primary"
              : "border-border text-muted-foreground hover:bg-accent/40"
          }`}
          title="Toggle Bold"
        >
          B
        </button>
        <button
          type="button"
          onClick={toggleItalic}
          className={`flex-1 h-7 rounded-md text-xs italic border transition-all ${
            italic
              ? "border-primary bg-primary/10 text-primary font-bold"
              : "border-border text-muted-foreground hover:bg-accent/40"
          }`}
          title="Toggle Italic"
        >
          I
        </button>
        <UppercaseButton active={resolvedUppercase} onClick={toggleUppercase} />
      </div>
    </div>
  );
}

function UppercaseButton({ active, onClick }: { active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex-1 h-7 rounded-md text-[9px] uppercase border transition-all ${
        active
          ? "border-primary bg-primary/10 text-primary font-bold"
          : "border-border text-muted-foreground hover:bg-accent/40"
      }`}
      title="Toggle Uppercase"
    >
      TT
    </button>
  );
}
