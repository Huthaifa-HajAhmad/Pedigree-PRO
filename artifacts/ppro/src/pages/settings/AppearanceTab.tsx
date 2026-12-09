// The Appearance tab: colour theme, accent colour and font family.
import { ThemeModeSection } from "@/pages/settings/ThemeModeSection";
import { FontFamilySection } from "@/pages/settings/FontFamilySection";

export function AppearanceTab() {
  return (
    <div className="space-y-6">
      <ThemeModeSection />
      <FontFamilySection />
    </div>
  );
}
