// Row of accent colour swatches; the selected one gets a ring and a check mark.
import { Check } from "lucide-react";
import { COLOR_PALETTES, useTheme } from "@/lib/theme";

export function AccentColorPicker() {
  const { colorPalette, setColorPalette } = useTheme();

  return (
    <div className="mt-4 pt-4 border-t border-border/50">
      <label className="text-[10px] text-muted-foreground uppercase tracking-wider block mb-2.5">Accent Color</label>
      <div className="flex flex-wrap items-center gap-3">
        {COLOR_PALETTES.map((palette) => {
          const isActive = colorPalette === palette.id;
          return (
            <button
              type="button"
              key={palette.id}
              onClick={() => setColorPalette(palette.id)}
              aria-label={palette.name}
              aria-pressed={isActive}
              title={palette.name}
              className="w-7 h-7 rounded-full transition-all hover:scale-110 flex items-center justify-center cursor-pointer"
              style={{
                backgroundColor: palette.hex,
                boxShadow: isActive ? `0 0 0 2px hsl(var(--background)), 0 0 0 4px ${palette.hex}` : `0 0 0 1px ${palette.hex}40`,
              }}
            >
              {isActive && <Check className="w-3.5 h-3.5 text-white" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
