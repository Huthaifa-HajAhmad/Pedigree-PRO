// Settings section for choosing the app's font family.
import { Type, Check } from "lucide-react";
import { PanelSection } from "@/components/shared/panels/PanelSection";
import { FONT_OPTIONS, useFont } from "@/lib/font";

export function FontFamilySection() {
  const { fontId, setFont } = useFont();

  return (
    <PanelSection title="Font Family" icon={<Type className="w-3.5 h-3.5" />}>
      <div className="space-y-2">
        {FONT_OPTIONS.map((f) => {
          const isActive = fontId === f.id;
          return (
            <button
              type="button"
              key={f.id}
              onClick={() => setFont(f.id)}
              aria-pressed={isActive}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg border transition-all text-left ${
                isActive ? "border-primary bg-primary/5" : "border-border hover:border-primary/40"
              }`}
            >
              <span
                className="w-10 h-10 rounded-lg flex items-center justify-center text-sm font-semibold border border-border"
                style={{
                  fontFamily:
                    f.id === "inter"
                      ? "'Inter', sans-serif"
                      : f.id === "plus-jakarta"
                      ? "'Plus Jakarta Sans', sans-serif"
                      : "'Manrope', sans-serif",
                }}
              >
                Aa
              </span>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-medium">{f.name}</div>
                <div className="text-[10px] text-muted-foreground">{f.desc}</div>
              </div>
              {isActive && <Check className="w-3.5 h-3.5 text-primary flex-shrink-0" />}
            </button>
          );
        })}
      </div>
    </PanelSection>
  );
}
