// Settings section that lists the colour themes and holds the accent colour picker.
import { Palette } from "lucide-react";
import { PanelSection } from "@/components/shared/panels/PanelSection";
import { THEMES, applyTheme, useTheme } from "@/lib/theme";
import { ThemeCard } from "@/pages/settings/ThemeCard";
import { AccentColorPicker } from "@/pages/settings/AccentColorPicker";

export function ThemeModeSection() {
  const { themeId, setTheme, colorPalette } = useTheme();

  return (
    <PanelSection title="Color Theme Mode" icon={<Palette className="w-3.5 h-3.5" />}>
      <div className="grid grid-cols-2 gap-3">
        {THEMES.map((t) => (
          <ThemeCard
            key={t.id}
            theme={t}
            isActive={themeId === t.id}
            onSelect={() => setTheme(t.id)}
            onPreview={() => applyTheme(t.id, colorPalette)}
            onPreviewEnd={() => applyTheme(themeId, colorPalette)}
          />
        ))}
      </div>
      <AccentColorPicker />
    </PanelSection>
  );
}
